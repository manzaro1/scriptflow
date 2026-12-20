"use client";

import React from 'react';
import SidebarContent from './SidebarContent';

const Sidebar = () => {
  return (
    <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar/70 p-3 md:flex">
      <SidebarContent />
    </aside>
  );
};

export default Sidebar;
