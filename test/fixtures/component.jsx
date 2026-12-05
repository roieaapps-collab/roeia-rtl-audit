import React from 'react';

export function Card() {
  return (
    <div className="ml-2 hover:mr-4 text-left" style={{ marginLeft: 8, textAlign: 'left', left: 0, position: 'absolute' }}>
      <span className={`pl-2 ${'x'} pr-1`}>مرحبا</span>
      <div dir="ltr">نص عربي</div>
      <i className="chevron-right"></i>
    </div>
  );
}

export const tree = { left: null, right: null };
