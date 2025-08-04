import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface CreatedUser {
  id: string;
  email: string;
  userData: {
    user_id_custom: string;
    full_name: string;
    role: string;
    branch?: string;
    joining_year?: number;
  };
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log('🔧 Starting complete system reset and seeding...');

    // Create Supabase client with service role key
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { action } = await req.json();

    if (action === 'reset') {
      console.log('🔴 Starting system reset...');
      
      // Get all users to delete
      const { data: { users }, error: listError } = await supabase.auth.admin.listUsers();
      if (listError) throw listError;

      console.log(`📊 Found ${users.length} users to delete`);

      // Delete all users from auth
      for (const user of users) {
        console.log(`🗑️ Deleting user: ${user.email}`);
        const { error: deleteError } = await supabase.auth.admin.deleteUser(user.id);
        if (deleteError) {
          console.error(`❌ Failed to delete user ${user.id}:`, deleteError);
        }
      }

      // Clear related tables
      console.log('🧹 Clearing related tables...');
      const tables = [
        'room_allocations',
        'user_role_assignments', 
        'leave_balances',
        'faculty_advisor_assignments',
        'course_faculty_assignments',
        'hostel_staff_assignments',
        'events',
        'hostel_rooms',
        'hostel_blocks'
      ];

      for (const table of tables) {
        const { error } = await supabase.from(table).delete().neq('id', '00000000-0000-0000-0000-000000000000');
        if (error) {
          console.error(`❌ Error clearing ${table}:`, error);
        } else {
          console.log(`✅ Cleared ${table}`);
        }
      }

      console.log('✅ System reset complete');
      
      return new Response(
        JSON.stringify({ success: true, message: 'System reset complete' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (action === 'seed') {
      console.log('🌱 Starting hierarchical user seeding...');
      
      const users = [
        {
          email: 'admin@iiitr.ac.in',
          password: 'Password@123',
          userData: {
            user_id_custom: 'ADMIN001',
            full_name: 'System Administrator',
            role: 'admin'
          }
        },
        {
          email: 'subadmin@iiitr.ac.in', 
          password: 'Password@123',
          userData: {
            user_id_custom: 'SUBADMIN001',
            full_name: 'Sub Administrator',
            role: 'sub_admin'
          }
        },
        {
          email: 'dean@iiitr.ac.in',
          password: 'Password@123', 
          userData: {
            user_id_custom: 'DEAN001',
            full_name: 'Academic Dean',
            role: 'dean'
          }
        },
        {
          email: 'hod.cs@iiitr.ac.in',
          password: 'Password@123',
          userData: {
            user_id_custom: 'HOD.CS001',
            full_name: 'Head of Computer Science',
            role: 'hod',
            branch: 'cs'
          }
        },
        {
          email: 'faculty.cs@iiitr.ac.in',
          password: 'Password@123',
          userData: {
            user_id_custom: 'FACULTY.CS001',
            full_name: 'Computer Science Faculty',
            role: 'faculty',
            branch: 'cs'
          }
        },
        {
          email: 'fa.cs2022@iiitr.ac.in',
          password: 'Password@123',
          userData: {
            user_id_custom: 'FA.CS2022.001',
            full_name: 'Faculty Advisor CS 2022',
            role: 'faculty',
            branch: 'cs'
          }
        },
        {
          email: 'cs22b1001@iiitr.ac.in',
          password: 'Password@123',
          userData: {
            user_id_custom: 'CS22B1001',
            full_name: 'Student Computer Science',
            role: 'student',
            branch: 'cs',
            joining_year: 2022
          }
        },
        {
          email: 'staff@iiitr.ac.in',
          password: 'Password@123',
          userData: {
            user_id_custom: 'STAFF001',
            full_name: 'Administrative Staff',
            role: 'staff'
          }
        },
        {
          email: 'warden.blocka@iiitr.ac.in',
          password: 'Password@123',
          userData: {
            user_id_custom: 'WARDEN.A001',
            full_name: 'Hostel Block A Warden',
            role: 'hostel_warden'
          }
        },
        {
          email: 'attender@iiitr.ac.in',
          password: 'Password@123',
          userData: {
            user_id_custom: 'ATTENDER001',
            full_name: 'Hostel Attender',
            role: 'attender'
          }
        }
      ];

      console.log(`📝 Creating ${users.length} users...`);
      const createdUsers: CreatedUser[] = [];

      // Create users sequentially
      for (const user of users) {
        console.log(`👤 Creating user: ${user.userData.full_name} (${user.email})`);
        console.log(`🔐 Password being set: ${user.password}`);
        
        try {
          // First, try to update existing user's password if they exist
          const { data: existingUsers } = await supabase.auth.admin.listUsers();
          const existingUser = existingUsers.users.find(u => u.email === user.email);
          
          if (existingUser) {
            console.log(`🔄 Updating existing user password: ${user.email}`);
            const { data: updateData, error: updateError } = await supabase.auth.admin.updateUserById(
              existingUser.id,
              { 
                password: user.password,
                user_metadata: user.userData
              }
            );
            
            if (updateError) {
              console.error(`❌ Failed to update password for ${user.email}:`, updateError);
            } else {
              console.log(`✅ Updated password for existing user: ${user.email}`);
              createdUsers.push({ ...user, id: existingUser.id });
              continue;
            }
          }
          
          // Create new user if doesn't exist
          const { data, error } = await supabase.auth.admin.createUser({
            email: user.email,
            password: user.password,
            email_confirm: true,
            user_metadata: user.userData
          });

          if (error) {
            console.error(`❌ Failed to create ${user.userData.full_name}:`, error);
            console.error(`❌ Error details:`, JSON.stringify(error, null, 2));
            continue;
          }

          if (data.user) {
            createdUsers.push({ ...user, id: data.user.id });
            console.log(`✅ Created user: ${user.userData.full_name} (ID: ${data.user.id})`);
            console.log(`✅ User created with email: ${data.user.email}`);
          } else {
            console.error(`❌ No user data returned for ${user.userData.full_name}`);
          }
        } catch (createError) {
          console.error(`❌ Exception creating user ${user.userData.full_name}:`, createError);
        }
      }

      console.log(`📊 Successfully created ${createdUsers.length}/${users.length} users`);

      // Wait for profiles to be created by trigger
      console.log('⏳ Waiting for profiles to be created...');
      await new Promise(resolve => setTimeout(resolve, 3000));

      // Verify profiles were created
      console.log('🔍 Verifying profiles creation...');
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('id, user_id_custom, full_name, role')
        .order('role');

      if (profilesError) {
        console.error('❌ Error fetching profiles:', profilesError);
      } else {
        console.log(`📋 Found ${profiles?.length || 0} profiles created`);
        profiles?.forEach(p => {
          console.log(`  - ${p.user_id_custom}: ${p.full_name} (${p.role})`);
        });
      }

      // Create relationships and assignments
      await createRelationships(supabase, createdUsers);

      console.log('✅ Hierarchical seeding complete');
      
      return new Response(
        JSON.stringify({ 
          success: true, 
          message: `Created ${createdUsers.length} users with proper hierarchical relationships`,
          usersCreated: createdUsers.length,
          expectedUsers: users.length,
          users: createdUsers.map(u => ({
            id: u.id,
            email: u.email,
            user_id_custom: u.userData.user_id_custom,
            full_name: u.userData.full_name,
            role: u.userData.role
          }))
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ error: 'Invalid action. Use "reset" or "seed"' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('❌ Operation failed:', error);
    return new Response(
      JSON.stringify({ 
        error: error.message,
        stack: error.stack 
      }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

async function createRelationships(supabase: any, users: CreatedUser[]) {
  try {
    console.log('🔗 Creating relationships and assignments...');
    
    const admin = users.find(u => u.userData.role === 'admin');
    const student = users.find(u => u.userData.role === 'student');
    const facultyAdvisor = users.find(u => u.userData.user_id_custom === 'FA.CS2022.001');
    const warden = users.find(u => u.userData.role === 'hostel_warden');
    const attender = users.find(u => u.userData.role === 'attender');

    if (!admin) {
      console.error('❌ Admin user not found for relationships');
      return;
    }

    console.log('🏢 Creating hostel infrastructure...');

    // Create hostel block
    const { data: hostelBlock, error: hostelError } = await supabase
      .from('hostel_blocks')
      .insert({
        name: 'Block A',
        total_floors: 3,
        rooms_per_floor: 20,
        gender_type: 'mixed',
        created_by: admin.id
      })
      .select()
      .single();

    if (hostelError) {
      console.error('❌ Error creating hostel block:', hostelError);
      return;
    }
    console.log(`✅ Created hostel block: ${hostelBlock.name} (ID: ${hostelBlock.id})`);

    // Create hostel room 101
    const { data: hostelRoom, error: roomError } = await supabase
      .from('hostel_rooms')
      .insert({
        hostel_block_id: hostelBlock.id,
        room_number: '101',
        floor_number: 1,
        capacity: 2,
        current_occupancy: 0
      })
      .select()
      .single();

    if (roomError) {
      console.error('❌ Error creating hostel room:', roomError);
      return;
    }
    console.log(`✅ Created hostel room: ${hostelRoom.room_number} (ID: ${hostelRoom.id})`);

    // Student room allocation
    if (student && hostelRoom) {
      console.log('🛏️ Allocating student to room...');
      const { error: allocationError } = await supabase
        .from('room_allocations')
        .insert({
          student_id: student.id,
          room_id: hostelRoom.id,
          allocated_by: admin.id,
          allocation_date: new Date().toISOString(),
          status: 'active'
        });

      if (allocationError) {
        console.error('❌ Error creating room allocation:', allocationError);
      } else {
        console.log(`✅ Allocated student ${student.userData.user_id_custom} to room ${hostelRoom.room_number}`);
        
        // Update room occupancy
        await supabase
          .from('hostel_rooms')
          .update({ current_occupancy: 1 })
          .eq('id', hostelRoom.id);
      }
    }

    // Faculty Advisor Assignment
    if (facultyAdvisor) {
      console.log('👨‍🏫 Creating faculty advisor assignment...');
      const { error: faError } = await supabase
        .from('faculty_advisor_assignments')
        .insert({
          faculty_id: facultyAdvisor.id,
          branch: 'cs',
          joining_year: 2022,
          assigned_by: admin.id
        });

      if (faError) {
        console.error('❌ Error creating faculty advisor assignment:', faError);
      } else {
        console.log(`✅ Assigned faculty advisor ${facultyAdvisor.userData.user_id_custom} to CS 2022 batch`);
      }
    }

    // Hostel Staff Assignment for Warden
    if (warden && hostelBlock) {
      console.log('🏠 Creating warden assignment...');
      const { error: wardenError } = await supabase
        .from('hostel_staff_assignments')
        .insert({
          staff_id: warden.id,
          hostel_block_id: hostelBlock.id,
          role_type: 'warden',
          is_head_warden: true,
          assigned_by: admin.id
        });

      if (wardenError) {
        console.error('❌ Error creating warden assignment:', wardenError);
      } else {
        console.log(`✅ Assigned warden ${warden.userData.user_id_custom} to ${hostelBlock.name}`);
      }
    }

    // Hostel Staff Assignment for Attender
    if (attender && hostelBlock && warden) {
      console.log('🧹 Creating attender assignment...');
      const { error: attenderError } = await supabase
        .from('hostel_staff_assignments')
        .insert({
          staff_id: attender.id,
          hostel_block_id: hostelBlock.id,
          role_type: 'attender',
          is_head_warden: false,
          assigned_by: warden.id
        });

      if (attenderError) {
        console.error('❌ Error creating attender assignment:', attenderError);
      } else {
        console.log(`✅ Assigned attender ${attender.userData.user_id_custom} to ${hostelBlock.name}`);
      }
    }

    console.log('✅ All relationships and assignments created successfully');
  } catch (error) {
    console.error('❌ Error creating relationships:', error);
  }
}