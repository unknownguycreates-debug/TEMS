import { lazy } from 'react'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import { DialogHost } from '@/components/common/dialogs'
import { EmailHost } from '@/components/common/email-dialog'
import { AppLayout, ManagersOnly } from '@/components/layout/app-layout'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { BACKEND } from '@/lib/api'
import Login from '@/pages/login'
import SetPassword from '@/pages/login-form'
import { NotFound, RouteError } from '@/pages/not-found'

const Dashboard = lazy(() => import('@/pages/dashboard'))
const Members = lazy(() => import('@/pages/members'))
const MemberProfile = lazy(() => import('@/pages/members/member-profile'))
const MyProfile = lazy(() => import('@/pages/my-profile'))
const Achievements = lazy(() => import('@/pages/achievements'))
const Activities = lazy(() => import('@/pages/activities'))
const ActivityDetails = lazy(() => import('@/pages/activities/activity-details'))
const Attendance = lazy(() => import('@/pages/attendance'))
const SessionDetails = lazy(() => import('@/pages/attendance/session-details'))
const Calendar = lazy(() => import('@/pages/calendar'))
const Reminders = lazy(() => import('@/pages/reminders'))
const Messages = lazy(() => import('@/pages/messages'))
const Tasks = lazy(() => import('@/pages/tasks'))
const TaskDetails = lazy(() => import('@/pages/tasks/task-details'))
const Locker = lazy(() => import('@/pages/locker'))
const OpportunityDetails = lazy(() => import('@/pages/locker/opportunity-details'))
const Events = lazy(() => import('@/pages/events'))
const EventDashboard = lazy(() => import('@/pages/events/event-dashboard'))
const EventReport = lazy(() => import('@/pages/events/event-report'))
const FundingPage = lazy(() => import('@/pages/funding'))
const FundingDetails = lazy(() => import('@/pages/funding/funding-details'))

const router = createBrowserRouter([
  ...(BACKEND ? [{ path: '/set-password', element: <SetPassword />, errorElement: <RouteError /> }] : []),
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
      { path: 'positions', element: <Navigate to="/profile" replace /> },
      { path: 'achievements', element: <Achievements /> },
      { path: 'activities', element: <Activities /> },
      { path: 'activities/:id', element: <ActivityDetails /> },
      { path: 'attendance', element: <Attendance /> },
      { path: 'attendance/members', element: <ManagersOnly to="/attendance"><Attendance view="members" /></ManagersOnly> },
      { path: 'attendance/:id', element: <ManagersOnly to="/attendance"><SessionDetails /></ManagersOnly> },
      { path: 'events', element: <Events /> },
      { path: 'events/:id/:tab?', element: <EventDashboard /> },
      { path: 'event-reports', element: <ManagersOnly to="/dashboard"><Events view="reports" /></ManagersOnly> },
      { path: 'event-reports/:id', element: <ManagersOnly to="/dashboard"><EventReport /></ManagersOnly> },
      { path: 'calendar/:view?', element: <Calendar /> },
      { path: 'reminders', element: <Reminders /> },
      { path: 'tasks', element: <Tasks /> },
      { path: 'tasks/progress', element: <ManagersOnly to="/tasks"><Tasks view="progress" /></ManagersOnly> },
      { path: 'tasks/emails', element: <ManagersOnly to="/tasks"><Tasks view="emails" /></ManagersOnly> },
      { path: 'tasks/:id', element: <TaskDetails /> },
      { path: 'locker', element: <Locker /> },
      { path: 'locker/resources', element: <Locker view="resources" /> },
      { path: 'locker/:id', element: <OpportunityDetails /> },
      { path: 'messages/:id?', element: <Messages /> },
      { path: 'funding', element: <FundingPage /> },
      { path: 'funding/budgets', element: <ManagersOnly to="/dashboard"><FundingPage view="budgets" /></ManagersOnly> },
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
      <EmailHost />
      <Toaster position="bottom-right" />
    </TooltipProvider>
  )
}
