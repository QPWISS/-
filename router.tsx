import { createBrowserRouter } from 'react-router-dom';
import { AppShell } from './AppShell';
import { RouteError } from './RouteError';
import { HomePage } from '@/pages/HomePage';
import { StatusPage } from '@/pages/StatusPage';
import { NotFoundPage } from '@/pages/NotFoundPage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'status', element: <StatusPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
