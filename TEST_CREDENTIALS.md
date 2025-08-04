# 🔐 UnivSync ERP - Test Credentials

## 🚀 **Quick Login Demo Accounts**

### **Method 1: Custom ID Login (Recommended)**
*Use the "Quick Login Demo" button on login page*

| Role | User ID | Password | Features Available |
|------|---------|----------|-------------------|
| **Admin** | `ADMIN` | `admin123` | Full system access, user management, reports |
| **Student** | `CS2024B0001` | `student123` | Grades, attendance, fees, leave, grievances |
| **Faculty** | `FACS2024B0001` | `faculty123` | Grade entry, attendance marking, leave approval |
| **HOD** | `HODS2024B0001` | `hod123` | Department oversight, faculty leave approval |
| **Dean** | `DEAN2024B0001` | `dean123` | Institution-level approvals, reports |

### **Method 2: Email Login**
*Use standard email/password login form*

| Role | Email | Password | Notes |
|------|--------|----------|-------|
| **Admin** | `admin@iiitr.edu.in` | `admin123` | System administrator |
| **Finance** | `finance@iiitr.edu.in` | `admin123` | Sub-admin for fee management |
| **Student 1** | `student1@iiitr.edu.in` | `student123` | CS Branch, has fee assignment |
| **Student 2** | `student2@iiitr.edu.in` | `student123` | ECE Branch, has waiver request |
| **Faculty 1** | `faculty1@iiitr.edu.in` | `faculty123` | CS Faculty, Dr. Rajesh Kumar |
| **Faculty 2** | `faculty2@iiitr.edu.in` | `faculty123` | ECE Faculty, Dr. Priya Sharma |

---

## 🧪 **Testing Scenarios**

### **🎓 Student Experience Testing**
1. **Login:** Use `CS2024B0001` / `student123`
2. **Fee Management:** View fee structure, check payment status
3. **Grades:** View current grades and GPA calculation
4. **Leave Application:** Submit leave request and track approval
5. **Grievances:** Submit a grievance with file attachment
6. **Hostel:** View room allocation and maintenance requests

### **👩‍🏫 Faculty Experience Testing**
1. **Login:** Use `FACS2024B0001` / `faculty123`
2. **Grade Entry:** Add grades for assigned courses
3. **Attendance:** Mark student attendance for classes
4. **Leave Management:** View and approve student leave requests
5. **Course Management:** View assigned courses and enrollments

### **🏛️ Admin Experience Testing**
1. **Login:** Use `ADMIN` / `admin123`
2. **User Management:** Create new users, assign roles
3. **Fee Management:** Set up fee structures, approve waivers
4. **Reports:** Generate attendance, financial, and academic reports
5. **System Settings:** Configure institution settings, grading scale
6. **Event Management:** Create campus events and manage RSVPs

---

## 🔄 **User Registration Testing**

### **Create New Test Users:**
1. **Go to:** Login page → "Create Account"
2. **Fill Form:** Email, password, full name, role, branch, year
3. **Auto-Generated:** System creates custom ID (e.g., CS2024B0002)
4. **Login:** Use either email or custom ID

### **Sample Registration Data:**
```
Email: test.student@example.com
Password: test123
Full Name: Test Student
Role: Student
Branch: CS
Year: 2024
Phone: +91-9876543220
```

---

## 📊 **System Validation Checklist**

### **✅ Authentication & Security**
- [ ] Custom ID login works (CS2024B0001 format)
- [ ] Email login works (standard format)  
- [ ] Role-based access control (students can't access admin features)
- [ ] Session persistence across browser refresh
- [ ] Logout functionality works properly

### **✅ Core Module Testing**
- [ ] **Grades:** Faculty can add, students can view, GPA calculates
- [ ] **Attendance:** Real-time marking, date filters, export works
- [ ] **Leave:** Submit → FA approve → HOD approve → Dean approve workflow
- [ ] **Fees:** Structure display, payment tracking, penalty calculation
- [ ] **Grievances:** Submit with attachments, admin can update status
- [ ] **Reports:** Generate and export CSV for all data types

### **✅ Data Integrity**
- [ ] Role assignments persist correctly
- [ ] Grade calculations are accurate
- [ ] Fee calculations include late penalties
- [ ] Leave balance tracking works
- [ ] Audit logs capture all changes

---

## 🚨 **Known Limitations & Notes**

### **Demo Data:**
- Limited sample courses and events
- Placeholder fee assignments for testing
- Mock attendance and grade data

### **Production Requirements:**
1. **Email SMTP:** Configure for notification delivery
2. **File Storage:** Set up document upload policies
3. **Backup Strategy:** Implement regular database backups
4. **Security Hardening:** Complete the 2 remaining auth warnings

### **Quick Setup:**
- All users created with password `admin123`, `student123`, or `faculty123`
- Use Quick Login Demo for fastest access
- System auto-generates realistic sample data on first use

---

*🎯 Ready for immediate testing and demonstration!*