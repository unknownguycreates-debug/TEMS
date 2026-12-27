import { lazy } from 'react'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import { DialogHost } from '@/components/common/dialogs'
import { AppLayout } from '@/components/layout/app-layout'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import Login from '@/pages/login'
import { NotFound, RouteError } from '@/pages/not-found'

const Dashboard = lazy(() => import('@/pages/dashboard'))
const Members = lazy(() => import('@/pages/members'))
const MemberProfile = lazy(() => import('@/pages/members/member-profile'))
const MyProfile = lazy(() => import('@/pages/my-profile'))
const Positions = lazy(() => import('@/pages/positions'))
const Achievements = lazy(() => import('@/pages/achievements'))
const Activities = lazy(() => import('@/pages/activities'))
const ActivityDetails = lazy(() => import('@/pages/activities/activity-details'))
const Calendar = lazy(() => import('@/pages/calendar'))
const Reminders = lazy(() => import('@/pages/reminders'))
const Messages = lazy(() => import('@/pages/messages'))
const FundingPage = lazy(() => import('@/pages/funding'))
const FundingDetails = lazy(() => import('@/pages/funding/funding-details'))

const router = createBrowserRouter([
  { path: '/login', element: <Login />, errorElement: <RouteError /> },
  {
    path: '/',
    element: <AppLayout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      { path: 'dashboard', element: <Dashboard /> },
      { path: 'members', element: <Members /> },
      { path: 'members/:id', element: <MemberProfile /> },
      { path: 'profile', element: <MyProfile /> },
      { path: 'positions', element: <Positions /> },
      { path: 'achievements', element: <Achievements /> },
      { path: 'activities', element: <Activities /> },
      { path: 'activities/:id', element: <ActivityDetails /> },
      { path: 'calendar/:view?', element: <Calendar /> },
      { path: 'reminders', element: <Reminders /> },
      { path: 'messages/:id?', element: <Messages /> },
      { path: 'funding', element: <FundingPage /> },
      { path: 'funding/budgets', element: <FundingPage view="budgets" /> },
      { path: 'funding/:id', element: <FundingDetails /> },
      { path: '*', element: <NotFound /> },
    ],
  },
])

export default function App() {
  return (
    <TooltipProvider delayDuration={200}>
      <RouterProvider router={router} />
      <DialogHost />
      <Toaster position="bottom-right" />
    </TooltipProvider>
  )
}
