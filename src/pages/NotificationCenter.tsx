import React from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { NotificationCenter as NotificationCenterComponent } from '@/components/notifications/NotificationCenter';

const NotificationCenterPage = () => {
  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Notification Center</h1>
          <p className="text-muted-foreground">
            Manage all your notifications in one place
          </p>
        </div>

        <NotificationCenterComponent />
      </div>
    </AppLayout>
  );
};

export default NotificationCenterPage;