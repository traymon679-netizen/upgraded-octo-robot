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
    <div className="flex min-h-screen flex-col bg-bg-light">
      {/* Top header with Streak branding */}
      {!isChat && (
        <header className="sticky top-0 z-20 bg-white shadow-sm">
          <div className="flex items-center justify-center py-2">
            <h1 className="text-2xl font-script font-bold text-fb-blue">Streak</h1>
          </div>
        </header>
      )}
      <main className={`flex-1 ${isChat ? '' : 'pb-16'}`}>
        <Outlet />
      </main>
      {!isChat && (
        <nav className="fixed bottom-0 left-0 right-0 z-20 flex justify-around border-t border-gray-200 bg-white py-2 shadow-lg">
          {tabs.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 px-3 py-1 text-xs font-medium transition-colors ${
                  isActive ? 'text-fb-blue' : 'text-text-medium'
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
