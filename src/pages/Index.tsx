import React, { useEffect } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { 
  GraduationCap, 
  Users, 
  Building, 
  BookOpen, 
  UserCheck, 
  FileText,
  ArrowRight,
  Loader2,
  Settings
} from 'lucide-react';
import campusImage from '@/assets/iiit-raichur-campus-bg.jpg';

const Index = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  const features = [
    {
      icon: Users,
      title: "User Management",
      description: "Comprehensive role-based access control with automated ID generation for students, faculty, and staff."
    },
    {
      icon: BookOpen,
      title: "Academic Module",
      description: "Course registration, timetables, attendance tracking, and transcript generation with approval workflows."
    },
    {
      icon: FileText,
      title: "Leave & Grievances",
      description: "Streamlined leave requests and grievance management with multi-level approval system."
    },
    {
      icon: Building,
      title: "Hostel & Mess",
      description: "Room allocation, maintenance requests, and mess attendance tracking for wardens."
    },
    {
      icon: UserCheck,
      title: "Smart Features",
      description: "AI-powered recommendations, workload optimization, and predictive analytics."
    }
  ];

  return (
    <div className="min-h-screen">
      {/* Hero Section with Campus Image */}
      <div 
        className="relative min-h-screen bg-cover bg-center bg-no-repeat animate-fade-in"
        style={{
          backgroundImage: `url(${campusImage})`,
        }}
      >
        {/* Gradient overlay at bottom */}
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-background/80" />
        
        {/* Content overlay */}
        <div className="relative z-10 flex items-center justify-center min-h-screen">
          <div className="text-center px-4 sm:px-6 lg:px-8 py-20">
            {/* Logo */}
            <div className="inline-flex items-center justify-center w-20 h-20 bg-white/20 backdrop-blur-sm rounded-full shadow-glow mb-8 border border-white/30">
              <GraduationCap className="h-10 w-10 text-white drop-shadow-sm" />
            </div>
            
            {/* Main Heading */}
            <h1 className="text-5xl md:text-7xl font-bold text-white mb-6 drop-shadow-2xl">
              IIIT Raichur ERP System
            </h1>
            <p className="text-xl md:text-2xl text-white/95 mb-4 drop-shadow-lg font-medium">
              Integrated Campus Management Portal
            </p>
            <p className="text-lg text-white/90 mb-12 max-w-3xl mx-auto drop-shadow-md">
              Comprehensive ERP solution for IIIT Raichur - streamlining academics, 
              administration, and campus life for students, faculty, and staff.
            </p>
            
            {/* CTA Buttons */}
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button 
                asChild 
                size="lg" 
                className="bg-white text-primary hover:bg-white/90 shadow-large text-lg px-8 py-4 h-auto font-medium"
              >
                <Link to="/auth">
                  Access Portal
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Link>
              </Button>
              <Button 
                variant="outline" 
                size="lg"
                className="border-2 border-white/60 text-white hover:bg-white/20 hover:border-white/80 backdrop-blur-sm text-lg px-8 py-4 h-auto font-medium hover:text-white"
              >
                Learn More
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="py-20 bg-background">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-foreground mb-4">
              IIIT Raichur Digital Campus
            </h2>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Comprehensive modules designed to handle every aspect of IIIT Raichur's administration
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {features.map((feature, index) => (
              <Card key={index} className="bg-card dark:bg-card/95 border-border shadow-soft hover:shadow-medium transition-all duration-300 hover:scale-105">
                <CardHeader>
                  <div className="w-12 h-12 bg-primary/10 dark:bg-primary/20 rounded-lg flex items-center justify-center mb-4">
                    <feature.icon className="h-6 w-6 text-primary" />
                  </div>
                  <CardTitle className="text-xl text-card-foreground">{feature.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription className="text-base text-muted-foreground">
                    {feature.description}
                  </CardDescription>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div className="py-20 bg-gradient-primary">
        <div className="max-w-4xl mx-auto text-center px-4 sm:px-6 lg:px-8">
          <h2 className="text-4xl font-bold text-white mb-4">
            Experience IIIT Raichur ERP
          </h2>
          <p className="text-xl text-white/90 mb-8">
            Join the IIIT Raichur community with our comprehensive digital campus platform.
          </p>
          <Button 
            asChild 
            size="lg" 
            className="bg-white text-primary hover:bg-white/90 text-lg px-8 py-4 h-auto"
          >
            <Link to="/auth">
              Access Portal
              <ArrowRight className="ml-2 h-5 w-5" />
            </Link>
          </Button>
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-sidebar py-12 border-t border-sidebar-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <div className="flex items-center justify-center mb-4">
              <GraduationCap className="h-8 w-8 text-sidebar-primary mr-3" />
              <span className="text-xl font-bold text-sidebar-foreground">IIIT Raichur ERP</span>
            </div>
            <p className="text-sidebar-foreground/80 mb-2">
              © 2025 IIIT Raichur ERP – Developed as Mini Project by Navi Sir & Team.
            </p>
            <p className="text-sidebar-foreground/60 text-sm">
              Indian Institute of Information Technology Raichur. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Index;
