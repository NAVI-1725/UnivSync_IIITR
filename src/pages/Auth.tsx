import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Navigate, Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, GraduationCap, Users, Building, ArrowLeft } from 'lucide-react';
import { QuickLoginDemo } from '@/components/auth/QuickLoginDemo';

const Auth = () => {
  const { user, signIn, loading } = useAuth();
  const [isLoading, setIsLoading] = useState(false);

  // Login form state
  const [userId, setUserId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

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

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    
    console.log('🔐 Auth form submission with userId:', userId);
    
    let email = userId;
    
    // Handle special case for ADMIN
    if (userId.toUpperCase() === 'ADMIN') {
      email = 'admin@iiitr.ac.in';
      console.log('🔧 ADMIN ID detected, using email:', email);
    } else if (!userId.includes('@')) {
      // Convert userId to email format for regular users
      email = `${userId.toLowerCase()}@iiitr.ac.in`;
      console.log('🔧 Converting userId to email:', email);
    }
    
    try {
      const { error } = await signIn(email, loginPassword);
      if (error) {
        console.error('❌ Sign in failed:', error);
      } else {
        console.log('✅ Sign in successful');
      }
    } catch (error) {
      console.error('🚨 Sign in error:', error);
    }
    
    setIsLoading(false);
  };


  return (
    <div className="min-h-screen bg-gradient-primary flex items-center justify-center p-4">
      {/* Back to Home Link */}
      <div className="absolute top-6 left-6">
        <Button
          asChild
          variant="ghost"
          className="text-white hover:bg-white/10 hover:text-white dark:text-white dark:hover:bg-white/10 dark:hover:text-white"
        >
          <Link to="/">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Home
          </Link>
        </Button>
      </div>
      
      <div className="w-full max-w-md">
        {/* Logo/Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-white/90 dark:bg-white/10 rounded-full shadow-glow mb-4 border border-white/30">
            <GraduationCap className="h-8 w-8 text-primary dark:text-white" />
          </div>
          <h1 className="text-3xl font-bold text-white drop-shadow-lg mb-2">IIIT Raichur ERP</h1>
          <p className="text-white/90 drop-shadow-md">College Management System</p>
        </div>

        {/* Auth Card */}
        <Card className="bg-card/95 dark:bg-card/98 backdrop-blur-sm shadow-large border border-border/50">
          <CardHeader className="space-y-1">
            <CardTitle className="text-2xl text-center text-card-foreground">Welcome</CardTitle>
            <CardDescription className="text-center text-muted-foreground">
              Sign in to access your dashboard
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSignIn} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="identifier" className="text-card-foreground">User ID</Label>
                <Input
                  id="identifier"
                  type="text"
                  placeholder="Enter your User ID (e.g., ADMIN, CS22B1001)"
                  value={userId}
                  onChange={(e) => setUserId(e.target.value)}
                  required
                  className="bg-background/80 dark:bg-background/90 border-border text-foreground placeholder:text-muted-foreground"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password" className="text-card-foreground">Password</Label>
                <Input
                  id="password"
                  type="password"
                  placeholder="Enter your password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  required
                  className="bg-background/80 dark:bg-background/90 border-border text-foreground placeholder:text-muted-foreground"
                />
              </div>
              <Button 
                type="submit" 
                className="w-full bg-primary text-primary-foreground hover:bg-primary/90 shadow-medium transition-all duration-200"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  'Sign In'
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Quick Demo Login */}
        <div className="mt-6">
          <QuickLoginDemo />
        </div>

        {/* Demo credentials */}
        <div className="mt-6 text-center">
          <div className="bg-white/10 dark:bg-black/20 backdrop-blur-sm rounded-lg p-4 text-white border border-white/20 dark:border-white/10">
            <p className="font-medium mb-2 text-white drop-shadow-sm">Demo System Available:</p>
            <p className="text-white/90 drop-shadow-sm">Use Quick Demo Login above or contact admin for accounts</p>
            <p className="text-white/90 drop-shadow-sm">All test users are pre-configured for role testing</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Auth;