import React from 'react';

interface EvolveLogoProps {
  className?: string;
  logoUrl?: string;
}

export const EvolveLogo: React.FC<EvolveLogoProps> = ({ className = '', logoUrl }) => {
  return (
    <div className={`evolve-logo-box ${className}`}>
      {logoUrl ? (
        <img src={logoUrl} alt="Evolve Logo" className="logo-img" />
      ) : (
        <div className="evolve-brand-badge">
          <img src="/evolve-logo.gif" alt="Evolve" width={40} height={40} style={{ objectFit: 'contain' }} />
          <div className="logo-text-group">
            <span className="logo-main-text">evolve</span>
            <span className="logo-sub-text">b e c o m i n g  b e t t e r</span>
          </div>
        </div>
      )}
    </div>
  );
};
