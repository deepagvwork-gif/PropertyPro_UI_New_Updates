import React from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip } from 'recharts';
import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { Folder } from 'lucide-react';
import { formatFileSize } from '../../utils/propertyImages';

interface StorageUsageCardProps {
  used: number;
  total: number;
}

export const StorageUsageCard: React.FC<StorageUsageCardProps> = ({ used, total }) => {
  // Calculate percentage
  const percent = total > 0 ? Math.round((used / total) * 100) : 0;
  
  // Dynamic color logic: green -> orange -> red as usage increases
  const getColorScheme = (percentage: number) => {
    if (percentage < 50) {
      return {
        primary: '#22c55e', // green-500
        secondary: '#e5e7eb', // gray-200
        text: '#15803d', // green-700
        progress: 'from-green-400 to-green-700'
      };
    } else if (percentage < 80) {
      return {
        primary: '#f59e0b', // orange-500
        secondary: '#e5e7eb', // gray-200
        text: '#d97706', // orange-600
        progress: 'from-orange-400 to-orange-600'
      };
    } else {
      return {
        primary: '#ef4444', // red-500
        secondary: '#e5e7eb', // gray-200
        text: '#dc2626', // red-600
        progress: 'from-red-400 to-red-700'
      };
    }
  };

  const colors = getColorScheme(percent);
  const free = Math.max(total - used, 0);

  // Data for pie chart
  const chartData = [
    { name: 'Used', value: used },
    { name: 'Free', value: free },
  ];

  // Handle unlimited storage case - show 50% visual for unlimited plans
  const displayChartData = total === -1 
    ? [{ name: 'Used', value: used }, { name: 'Free', value: used }]
    : chartData;

  return (
    <div className="glass-card rounded-xl p-6 glow flex flex-col h-full">
      <div className="flex items-center justify-between mb-4">
        <div className="w-12 h-12 glass rounded-lg flex items-center justify-center">
          <Folder className="w-6 h-6 text-green-800" />
        </div>
      </div>
      
      <h3 className="text-sm font-medium text-glass-muted mb-1">Total Storage Used</h3>
      
      {/* Donut Chart Container */}
      <div className="relative w-full h-[110px] flex items-center justify-center">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={displayChartData}
              cx="50%"
              cy="50%"
              innerRadius={36}
              outerRadius={48}
              startAngle={90}
              endAngle={450}
              dataKey="value"
              paddingAngle={2}
            >
              {displayChartData.map((entry, index) => (
                <Cell 
                  key={`cell-${index}`} 
                  fill={index === 0 ? colors.primary : colors.secondary}
                  strokeWidth={0}
                />
              ))}
            </Pie>
            <RechartsTooltip 
              formatter={(value: number) => formatFileSize(value)}
              contentStyle={{
                backgroundColor: 'rgba(249, 247, 231, 0.95)',
                border: '1px solid rgba(5, 55, 37, 0.2)',
                borderRadius: '8px',
                padding: '8px 12px',
                backdropFilter: 'blur(10px)',
              }}
              labelStyle={{
                color: '#053725',
                fontWeight: 600,
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        
        {/* Center Label with Tooltip */}
        <TooltipPrimitive.Provider delayDuration={200}>
          <TooltipPrimitive.Root>
            <TooltipPrimitive.Trigger asChild>
              <div className="absolute inset-0 flex flex-col items-center justify-center cursor-pointer pointer-events-auto">
                <span className="text-2xl font-extrabold text-glass" style={{ color: colors.text }}>
                  {total === -1 ? '∞' : `${percent}%`}
                </span>
                <span className="text-xs text-glass-muted mt-0.5">
                  {total === -1 ? 'Unlimited' : 'used'}
                </span>
              </div>
            </TooltipPrimitive.Trigger>
            <TooltipPrimitive.Portal>
              <TooltipPrimitive.Content
                className="rounded-lg px-4 py-2 shadow-lg z-[9999]"
                sideOffset={8}
                style={{
                  backgroundColor: 'rgba(249, 247, 231, 0.98)',
                  backdropFilter: 'blur(10px)',
                  border: '1px solid rgba(5, 55, 37, 0.3)',
                  boxShadow: '0 4px 12px rgba(5, 55, 37, 0.15)',
                }}
              >
                <div className="text-sm text-glass font-medium space-y-1">
                  <div>Used: {formatFileSize(used)}</div>
                  <div>Total: {total === -1 ? 'Unlimited' : formatFileSize(total)}</div>
                </div>
                <TooltipPrimitive.Arrow 
                  style={{ 
                    fill: 'rgba(249, 247, 231, 0.98)',
                    stroke: 'rgba(5, 55, 37, 0.3)',
                    strokeWidth: 1
                  }} 
                />
              </TooltipPrimitive.Content>
            </TooltipPrimitive.Portal>
          </TooltipPrimitive.Root>
        </TooltipPrimitive.Provider>
      </div>
    </div>
  );
};

