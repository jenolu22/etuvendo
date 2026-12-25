import React, { createContext, useContext } from 'react';

const MarketplaceContext = createContext(null);

export function MarketplaceProvider({ value, children }) {
  return <MarketplaceContext.Provider value={value}>{children}</MarketplaceContext.Provider>;
}

export function useMarketplace() {
  const context = useContext(MarketplaceContext);
  if (!context) throw new Error('EtuVendo doit être affiché dans MarketplaceProvider.');
  return context;
}
