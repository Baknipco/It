/* مجموعه آیکون‌های برداری سامانه — همگی inline SVG */
import React from 'react';

type P = { size?: number; className?: string };
const mk = (nodes: React.ReactNode, filled = false) =>
  function Icon({ size = 18, className }: P) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'}
        stroke={filled ? 'none' : 'currentColor'} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"
        className={className} aria-hidden="true">
        {nodes}
      </svg>
    );
  };

export const IcDash = mk(<><rect x="3" y="3" width="8" height="8" rx="1.5" /><rect x="13" y="3" width="8" height="5" rx="1.5" /><rect x="13" y="10" width="8" height="11" rx="1.5" /><rect x="3" y="13" width="8" height="8" rx="1.5" /></>);
export const IcWrench = mk(<path d="M14.7 6.3a4.5 4.5 0 0 0-6 5.6L3 17.6V21h3.4l5.7-5.7a4.5 4.5 0 0 0 5.6-6l-3 3-2.8-.7-.7-2.8 3-3z" />);
export const IcGear = mk(<><circle cx="12" cy="12" r="3.2" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.55-1 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34h.01a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87v.01a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.55 1z" /></>);
export const IcClipboard = mk(<><rect x="5" y="4" width="14" height="17" rx="2" /><path d="M9 2h6v4H9zM9 11h6M9 15h4" /></>);
export const IcBox = mk(<><path d="M21 8l-9-5-9 5v8l9 5 9-5V8z" /><path d="M3.3 8.3L12 13l8.7-4.7M12 13v9" /></>);
export const IcChart = mk(<><path d="M3 3v18h18" /><path d="M7 15v3M11 10v8M15 13v5M19 6v12" /></>);
export const IcSearch = mk(<><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></>);
export const IcBell = mk(<><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" /></>);
export const IcPlus = mk(<path d="M12 5v14M5 12h14" />);
export const IcX = mk(<path d="M18 6L6 18M6 6l12 12" />);
export const IcCheck = mk(<path d="M20 6L9 17l-5-5" />);
export const IcChevD = mk(<path d="M6 9l6 6 6-6" />);
export const IcChevS = mk(<path d="M9 6l6 6-6 6" />); // در RTL به چپ اشاره می‌کند
export const IcChevP = mk(<path d="M15 6l-6 6 6 6" />);
export const IcCal = mk(<><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M8 3v4M16 3v4M3 10h18" /></>);
export const IcQr = mk(<><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3h-3zM20 14h1M14 20h1M18 18h3v3h-3z" /></>);
export const IcPrint = mk(<><path d="M6 9V3h12v6" /><rect x="3" y="9" width="18" height="8" rx="1.5" /><path d="M6 14h12v7H6z" /></>);
export const IcDown = mk(<><path d="M12 3v12M7 10l5 5 5-5" /><path d="M4 21h16" /></>);
export const IcUp = mk(<><path d="M12 21V9M7 14l5-5 5 5" /><path d="M4 3h16" /></>);
export const IcFilter = mk(<path d="M3 5h18l-7 8v5l-4 2v-7L3 5z" />);
export const IcEdit = mk(<><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" /></>);
export const IcTrash = mk(<><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" /><path d="M10 11v6M14 11v6" /></>);
export const IcEye = mk(<><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" /><circle cx="12" cy="12" r="3" /></>);
export const IcUser = mk(<><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" /></>);
export const IcUsers = mk(<><circle cx="9" cy="8" r="3.5" /><path d="M2 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5" /><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M17.5 14.7c2.6.6 4.5 2.3 4.5 5.3" /></>);
export const IcOut = mk(<><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="M16 17l5-5-5-5M21 12H9" /></>);
export const IcAlert = mk(<><path d="M12 3L2 20h20L12 3z" /><path d="M12 10v4M12 17.5v.5" /></>);
export const IcClock = mk(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.5 2" /></>);
export const IcDoc = mk(<><path d="M6 2h9l5 5v15H6V2z" /><path d="M15 2v5h5M9 12h6M9 16h6" /></>);
export const IcShield = mk(<><path d="M12 2l8 3v6c0 5.5-3.8 9.5-8 11-4.2-1.5-8-5.5-8-11V5l8-3z" /><path d="M9 12l2 2 4-4" /></>);
export const IcScan = mk(<><path d="M3 7V4a1 1 0 0 1 1-1h3M17 3h3a1 1 0 0 1 1 1v3M21 17v3a1 1 0 0 1-1 1h-3M7 21H4a1 1 0 0 1-1-1v-3" /><path d="M7 12h10" /></>);
export const IcArrow = mk(<><path d="M4 12h16M14 6l6 6-6 6" /></>);
export const IcHist = mk(<><path d="M3 12a9 9 0 1 0 3-6.7M3 4v4h4" /><path d="M12 7v5l4 2" /></>);
export const IcZap = mk(<path d="M13 2L4 14h6l-1 8 9-12h-6l1-8z" />);
export const IcGauge = mk(<><path d="M4 15a8 8 0 1 1 16 0" /><path d="M12 15l4-5" /><path d="M2 15h2M20 15h2M12 5v2" /></>);
export const IcBuild = mk(<><rect x="4" y="3" width="16" height="18" rx="1" /><path d="M8 7h2M14 7h2M8 11h2M14 11h2M8 15h2M14 15h2M10 21v-3h4v3" /></>);
export const IcTag = mk(<><path d="M3 12V3h9l9 9-9 9-9-9z" /><circle cx="8" cy="8" r="1.6" /></>);
export const IcRefresh = mk(<><path d="M21 12a9 9 0 1 1-2.6-6.3M21 3v5h-5" /></>);
export const IcMenu = mk(<path d="M4 6h16M4 12h16M4 18h16" />);
export const IcTruck = mk(<><path d="M1 8h13v9H1zM14 11h4l3 3v3h-7" /><circle cx="6" cy="19" r="1.8" /><circle cx="17.5" cy="19" r="1.8" /></>);
export const IcSave = mk(<><path d="M5 3h11l5 5v13H5V3z" /><path d="M8 3v5h7V3M8 21v-7h8v7" /></>);
export const IcCam = mk(<><path d="M4 8h3l2-3h6l2 3h3v12H4V8z" /><circle cx="12" cy="13" r="3.5" /></>);
export const IcInfo = mk(<><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8v.5" /></>);
export const IcDot = mk(<circle cx="12" cy="12" r="5" />, true);
export const IcNut = mk(<><path d="M12 2l8.5 5v10L12 22l-8.5-5V7L12 2z" /><circle cx="12" cy="12" r="3.4" /></>);
