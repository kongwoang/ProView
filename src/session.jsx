import { createContext, useContext, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const Session = createContext(null);
export const useSession = () => useContext(Session);

export function Workspace({ api, children }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
      }),
  );
  const [user, setUser] = useState(() => api.me());
  return (
    <Session.Provider
      value={{
        api,
        user,
        loading: false,
        logout: async () => {},
        reloadUser: async () => setUser(api.me()),
      }}
    >
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </Session.Provider>
  );
}
