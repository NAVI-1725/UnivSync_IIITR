import React from 'react';
import { Badge } from '@/components/ui/badge';
import { useYearLogic } from '@/hooks/useYearLogic';

interface YearDisplayProps {
  joiningYear?: number;
  branch?: string;
  className?: string;
  variant?: 'default' | 'secondary' | 'outline' | 'destructive';
  showBatch?: boolean;
}

export const YearDisplay: React.FC<YearDisplayProps> = ({
  joiningYear,
  branch,
  className = '',
  variant = 'outline',
  showBatch = false
}) => {
  const { getStudentYearDisplay, getYearBatch } = useYearLogic();

  if (!joiningYear || !branch) {
    return null;
  }

  const displayText = showBatch 
    ? getYearBatch(joiningYear, branch)
    : getStudentYearDisplay(joiningYear, branch);

  return (
    <Badge variant={variant} className={`text-xs ${className}`}>
      {displayText}
    </Badge>
  );
};

export default YearDisplay;