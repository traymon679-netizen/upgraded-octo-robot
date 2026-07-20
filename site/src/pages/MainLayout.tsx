import { Outlet, NavLink, useLocation } from 'react-router-dom';

const tabs = [
  { to: '/discover', label: 'Discover', icon: '🔥' },
  { to: '/matches', label: 'Matches', icon: '💬' },
  { to: '/profile', label: 'Profile', icon: '👤' },
];

export default function MainLayout() {
  const location = useLocation();
  const isChat = location.pathname.startsWith('/chat/');

  return (
    <div className="flex min-h-screen flex-col bg-gray-50">
      <main className={`flex-1 ${isChat ? '' : 'pb-16'}`}>
        <Outlet />
      </main>
      {!isChat && (
        <nav className="fixed bottom-0 left-0 right-0 z-20 flex justify-around border-t bg-white py-2 shadow-lg">
          {tabs.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 px-3 py-1 text-xs font-medium transition-colors ${
                  isActive ? 'text-orange-600' : 'text-gray-400'
                }`
              }
            >
              <span className="text-xl">{tab.icon}</span>
              {tab.label}
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  );
}
