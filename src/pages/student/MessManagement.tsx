import React from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Utensils } from 'lucide-react';

const MessManagement = () => {
  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Mess Management</h1>
          <p className="text-muted-foreground">View mess menu and manage meal plans</p>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Mess Services</CardTitle>
            <CardDescription>Meal plans and mess attendance</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-center py-8">
              <Utensils className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-semibold mb-2">Mess Management Under Development</h3>
              <p className="text-muted-foreground">Mess management system is being built</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
};

export default MessManagement;