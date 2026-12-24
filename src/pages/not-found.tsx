import { Compass } from 'lucide-react'
import { Link } from 'react-router-dom'
import { EmptyState } from '@/components/common/blocks'
import { Button } from '@/components/ui/button'

const Home = () => <Button asChild variant="outline"><Link to="/dashboard">Go to dashboard</Link></Button>

export function NotFound({ what = 'page' }: { what?: string }) {
  return <div className="bg-card rounded-lg border"><EmptyState icon={Compass} title={`We could not find that ${what}`} body="It may have been deleted, or the link may be out of date." action={<Home />} /></div>
}

export function RouteError() {
  return <div className="flex min-h-dvh items-center justify-center p-6"><EmptyState icon={Compass} title="This page could not load" body="Refresh to try again. If it keeps happening, reset the demo data from the account menu." action={<Home />} /></div>
}
