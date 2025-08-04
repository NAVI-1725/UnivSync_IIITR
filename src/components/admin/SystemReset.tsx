import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertTriangle, RefreshCw, Users, Database } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';

export const SystemReset = () => {
  const [isResetting, setIsResetting] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);

  const resetSystem = async () => {
    setIsResetting(true);
    console.log('🔴 Starting system reset...');
    
    try {
      const { data, error } = await supabase.functions.invoke('reset-and-seed-system', {
        body: { action: 'reset' }
      });

      if (error) throw error;

      console.log('✅ System reset complete');
      toast({
        title: "System Reset Complete",
        description: "All users and test data have been cleared.",
      });
    } catch (error) {
      console.error('❌ Reset failed:', error);
      toast({
        title: "Reset Failed",
        description: "Error during system reset. Check console for details.",
        variant: "destructive",
      });
    } finally {
      setIsResetting(false);
    }
  };

  const seedHierarchicalUsers = async () => {
    setIsSeeding(true);
    console.log('🌱 Starting hierarchical user seeding...');
    
    try {
      const { data, error } = await supabase.functions.invoke('reset-and-seed-system', {
        body: { action: 'seed' }
      });

      if (error) throw error;

      console.log('✅ Hierarchical seeding complete');
      toast({
        title: "Seeding Complete",
        description: `Created ${data.users || 0} users with proper hierarchical relationships.`,
      });

    } catch (error) {
      console.error('❌ Seeding failed:', error);
      toast({
        title: "Seeding Failed",
        description: "Error during user creation. Check console for details.",
        variant: "destructive",
      });
    } finally {
      setIsSeeding(false);
    }
  };


  return (
    <div className="space-y-4">
      <Card className="border-destructive/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            IIIT Raichur ERP Setup
          </CardTitle>
          <CardDescription>
            Clean system reset and production-ready hierarchical user structure for IIIT Raichur
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <h4 className="font-medium flex items-center gap-2">
              <Database className="h-4 w-4" />
              Step 1: Clean Reset
            </h4>
            <p className="text-sm text-muted-foreground">
              Remove all test data and reset all tables for fresh IIIT Raichur setup
            </p>
            <Button 
              onClick={resetSystem}
              disabled={isResetting || isSeeding}
              variant="destructive"
              className="w-full"
            >
              {isResetting ? (
                <>
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  Resetting System...
                </>
              ) : (
                <>
                  <Database className="h-4 w-4 mr-2" />
                  Reset System
                </>
              )}
            </Button>
          </div>

          <div className="space-y-2">
            <h4 className="font-medium flex items-center gap-2">
              <Users className="h-4 w-4" />
              Step 2: IIIT Raichur Structure
            </h4>
            <p className="text-sm text-muted-foreground">
              Create production-ready users and hierarchical structure for IIIT Raichur campus
            </p>
            <Button 
              onClick={seedHierarchicalUsers}
              disabled={isResetting || isSeeding}
              className="w-full"
            >
              {isSeeding ? (
                <>
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  Creating Users...
                </>
              ) : (
                <>
                  <Users className="h-4 w-4 mr-2" />
                  Seed Hierarchical Users
                </>
              )}
            </Button>
          </div>

          <div className="bg-muted/50 p-3 rounded-lg">
            <h5 className="font-medium text-sm mb-1">IIIT Raichur Hierarchy:</h5>
            <ul className="text-xs text-muted-foreground space-y-1">
              <li>👑 Super Admin + Academic/Hostel Sub-Admins</li>
              <li>🏛️ Dean (All branches) + HoD (CSE)</li>
              <li>👨‍🏫 Faculty Advisor (CSE 2022) + Regular Faculty</li>
              <li>🏠 Warden (Block A) + Attender (Block A)</li>
              <li>👨‍🎓 Student (CS22B1001) with full mappings</li>
              <li>🔗 Complete approval chains & role assignments</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};