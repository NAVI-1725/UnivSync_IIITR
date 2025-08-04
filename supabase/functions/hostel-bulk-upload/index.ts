import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.53.0'
import { corsHeaders } from '../_shared/cors.ts'

const supabase = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
)

interface StudentRow {
  roll_number: string;
  name: string;
  email?: string;
  gender: string;
  branch: string;
  year_of_joining: number;
  phone?: string;
}

interface RoomAllocationRow {
  room_number: string;
  student_1_roll_no?: string;
  student_2_roll_no?: string;
  student_3_roll_no?: string;
  student_4_roll_no?: string;
}

interface BulkUploadRequest {
  session_id: string;
  upload_type: 'student_creation' | 'room_allocation';
  students?: StudentRow[];
  room_allocations?: RoomAllocationRow[];
  csv_data?: string;
  file_name?: string;
  auto_allocate?: boolean;
}

async function processRoomAllocations(
  sessionId: string,
  roomAllocations: RoomAllocationRow[],
  fileName: string
) {
  console.log(`Processing ${roomAllocations.length} room allocations`)

  // Create upload tracking record
  const { data: uploadRecord, error: uploadError } = await supabase
    .from('hostel_bulk_upload_logs')
    .insert({
      session_id: sessionId,
      file_name: fileName || `room_allocation_${new Date().toISOString()}`,
      uploaded_by: (await supabase.auth.getUser()).data.user?.id,
      total_rows: roomAllocations.length,
      status: 'processing'
    })
    .select()
    .single()

  if (uploadError) throw uploadError

  const successful = []
  const failed = []
  let successCount = 0

  for (let i = 0; i < roomAllocations.length; i++) {
    const allocation = roomAllocations[i]
    const rowNumber = i + 1

    try {
      // Find room by room number
      const { data: rooms, error: roomError } = await supabase
        .from('hostel_rooms')
        .select(`
          id, 
          room_number, 
          capacity,
          hostel_blocks!inner(name)
        `)
        .eq('room_number', allocation.room_number)

      if (roomError || !rooms || rooms.length === 0) {
        failed.push({
          row: rowNumber,
          room_number: allocation.room_number,
          error: 'Room not found'
        })
        continue
      }

      const room = rooms[0]

      // Get student roll numbers from allocation
      const studentRolls = [
        allocation.student_1_roll_no,
        allocation.student_2_roll_no,
        allocation.student_3_roll_no,
        allocation.student_4_roll_no
      ].filter(roll => roll && roll.trim())

      if (studentRolls.length === 0) {
        failed.push({
          row: rowNumber,
          room_number: allocation.room_number,
          error: 'No student roll numbers provided'
        })
        continue
      }

      if (studentRolls.length > room.capacity) {
        failed.push({
          row: rowNumber,
          room_number: allocation.room_number,
          error: `Too many students (${studentRolls.length}) for room capacity (${room.capacity})`
        })
        continue
      }

      // Validate and find students
      const validStudents = []
      let validationFailed = false

      for (const rollNo of studentRolls) {
        const { data: students, error: studentError } = await supabase
          .from('profiles')
          .select('id, user_id_custom, full_name, role')
          .eq('user_id_custom', rollNo)
          .eq('role', 'student')

        if (studentError || !students || students.length === 0) {
          failed.push({
            row: rowNumber,
            room_number: allocation.room_number,
            error: `Student with roll number ${rollNo} not found`
          })
          validationFailed = true
          break
        }

        // Check if student already has allocation in this session
        const { data: existingAllocation } = await supabase
          .from('room_allocations')
          .select('id')
          .eq('session_id', sessionId)
          .eq('student_id', students[0].id)

        if (existingAllocation && existingAllocation.length > 0) {
          failed.push({
            row: rowNumber,
            room_number: allocation.room_number,
            error: `Student ${rollNo} already has an allocation in this session`
          })
          validationFailed = true
          break
        }

        validStudents.push(students[0])
      }

      if (validationFailed) continue

      // Allocate students to room
      const allocations = validStudents.map((student, index) => ({
        session_id: sessionId,
        student_id: student.id,
        room_id: room.id,
        bed_number: index + 1,
        allocation_type: 'bulk_upload',
        allocated_by: uploadRecord.uploaded_by
      }))

      const { data: allocationResult, error: allocationError } = await supabase
        .from('room_allocations')
        .insert(allocations)
        .select()

      if (allocationError) {
        failed.push({
          row: rowNumber,
          room_number: allocation.room_number,
          error: `Allocation failed: ${allocationError.message}`
        })
        continue
      }

      // Send notifications to students
      for (const student of validStudents) {
        await supabase
          .from('hostel_allocation_notifications')
          .insert({
            session_id: sessionId,
            user_id: student.id,
            notification_type: 'allocation_confirmed',
            title: 'Room Allocated via Bulk Upload',
            message: `You have been allocated to room ${allocation.room_number} via administrative bulk upload.`
          })
      }

      successful.push({
        row: rowNumber,
        room_number: allocation.room_number,
        students: validStudents.map(s => s.user_id_custom),
        allocations: allocationResult
      })
      successCount++

    } catch (error) {
      console.error(`Error processing row ${rowNumber}:`, error)
      failed.push({
        row: rowNumber,
        room_number: allocation.room_number,
        error: `Processing error: ${error.message}`
      })
    }
  }

  // Update upload record
  await supabase
    .from('hostel_bulk_upload_logs')
    .update({
      successful_allocations: successCount,
      failed_allocations: failed.length,
      upload_data: { successful, failed },
      error_details: failed.length > 0 ? { failed_rows: failed } : null,
      status: 'completed',
      completed_at: new Date().toISOString()
    })
    .eq('id', uploadRecord.id)

  return {
    upload_id: uploadRecord.id,
    successful_allocations: successCount,
    failed_allocations: failed.length,
    results: { successful, failed }
  }
}

async function processStudentCreation(
  students: StudentRow[],
  sessionId?: string,
  autoAllocate = false
) {
  console.log(`Processing ${students.length} students for creation`)

  const processedStudents = []
  const errors = []
  let processedCount = 0

  for (const student of students) {
    try {
      // Validate required fields
      if (!student.roll_number || !student.name || !student.gender || !student.branch || !student.year_of_joining) {
        throw new Error('Missing required fields: roll_number, name, gender, branch, year_of_joining')
      }

      // Check if student already exists
      const { data: existingStudent } = await supabase
        .from('profiles')
        .select('id, user_id_custom')
        .eq('user_id_custom', student.roll_number)
        .single()

      let studentId = existingStudent?.id

      if (!existingStudent) {
        // Create new student profile
        const { data: newStudent, error: studentError } = await supabase
          .from('profiles')
          .insert({
            user_id_custom: student.roll_number,
            full_name: student.name,
            email: student.email || `${student.roll_number.toLowerCase()}@iiitr.ac.in`,
            role: 'student',
            branch: student.branch,
            joining_year: student.year_of_joining,
            gender: student.gender,
            phone: student.phone
          })
          .select()
          .single()

        if (studentError) throw studentError
        studentId = newStudent.id
      }

      processedStudents.push({
        roll_number: student.roll_number,
        name: student.name,
        status: 'success'
      })
      processedCount++

    } catch (error) {
      console.error(`Error processing student ${student.roll_number}:`, error)
      errors.push({
        roll_number: student.roll_number,
        name: student.name,
        error: error.message
      })
    }
  }

  return {
    processed_count: processedCount,
    failed_count: errors.length,
    processed_students: processedStudents,
    errors: errors
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const requestData: BulkUploadRequest = await req.json()
    const { session_id, upload_type } = requestData

    if (!session_id) {
      return new Response(
        JSON.stringify({ error: 'Session ID is required' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      )
    }

    let result

    if (upload_type === 'room_allocation') {
      const { room_allocations, file_name } = requestData
      if (!room_allocations || !Array.isArray(room_allocations)) {
        return new Response(
          JSON.stringify({ error: 'Room allocations array is required for room allocation upload' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
        )
      }

      result = await processRoomAllocations(session_id, room_allocations, file_name || 'bulk_upload.csv')
      
      return new Response(
        JSON.stringify({
          success: true,
          upload_type: 'room_allocation',
          ...result
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )

    } else {
      // Default to student creation
      const { students, auto_allocate = false } = requestData
      if (!students || !Array.isArray(students)) {
        return new Response(
          JSON.stringify({ error: 'Students array is required for student creation upload' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
        )
      }

      result = await processStudentCreation(students, session_id, auto_allocate)
      
      return new Response(
        JSON.stringify({
          success: true,
          upload_type: 'student_creation',
          ...result
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

  } catch (error) {
    console.error('Bulk upload error:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    )
  }
})