import React from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { UserManagement } from '@/components/admin/UserManagement';
import { AdminUserCreator } from '@/components/admin/AdminUserCreator';

const UserManagementNew = () => {
  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Admin Setup Section */}
        <AdminUserCreator />
        
        {/* Main User Management */}
        <UserManagement />
      </div>
    </AppLayout>
  );
};

export default UserManagementNew;