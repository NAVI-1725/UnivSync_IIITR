# IIIT Raichur ERP System

## Project Overview

A comprehensive Educational Management System designed for IIIT Raichur, providing complete digital infrastructure for academic administration, student services, and campus operations.

**Developed as Mini Project by Navi Sir & Team**

## Features

- **User Management**: Role-based access control for students, faculty advisors, and staff
- **Academic Module**: Course registration, attendance, grades, and transcripts
- **Leave Management**: Multi-level approval workflows for all user types
- **Hostel & Mess**: Room allocation and maintenance tracking
- **Grievance System**: Streamlined complaint handling and resolution
- **Smart Analytics**: Real-time insights and reporting

## Technologies Used

This project is built with modern web technologies:

- **Frontend**: React 18, TypeScript, Tailwind CSS
- **UI Components**: shadcn/ui component library
- **Backend**: Supabase (PostgreSQL, Real-time subscriptions)
- **Authentication**: Supabase Auth with Role-based Access Control
- **File Storage**: Supabase Storage for documents and images
- **PDF Generation**: jsPDF for transcripts and reports
- **Build Tool**: Vite for fast development and optimized builds

## Development Setup

### Prerequisites
- Node.js 18+ and npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

### Installation Steps

```sh
# Clone the repository
git clone <YOUR_GIT_URL>

# Navigate to project directory
cd iiit-raichur-erp

# Install dependencies
npm install

# Start development server
npm run dev
```

The development server will start at `http://localhost:5173`

### Available Scripts

```sh
npm run dev          # Start development server
npm run build        # Build for production
npm run preview      # Preview production build
npm run lint         # Run ESLint for code quality
```

## Database Schema

The system uses Supabase PostgreSQL with the following core tables:
- `profiles` - User information and roles
- `courses` - Academic course catalog
- `course_registrations` - Student course enrollments
- `leave_requests` - Leave management system
- `grievances` - Complaint and issue tracking
- `hostel_rooms` - Accommodation management
- `grades` - Academic performance tracking

## Deployment

The application can be deployed on various platforms:

### Vercel (Recommended)
1. Connect your GitHub repository to Vercel
2. Vercel will automatically detect the Vite configuration
3. Set up environment variables if needed
4. Deploy with automatic CI/CD

### Other Platforms
- Netlify
- AWS Amplify
- Railway
- Render

## Project Structure

```
src/
├── components/         # Reusable UI components
├── pages/             # Main application pages
├── hooks/             # Custom React hooks
├── contexts/          # React context providers
├── lib/               # Utility functions
├── integrations/      # External service integrations
└── assets/           # Static assets (images, etc.)
```

## Contributing

This is an educational project developed for IIIT Raichur. For any suggestions or improvements:

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## License

© 2024 Indian Institute of Information Technology Raichur. All rights reserved.

---

**Contact**: For any queries about this project, please contact the development team at IIIT Raichur.