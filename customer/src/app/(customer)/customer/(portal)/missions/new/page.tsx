import {redirect} from 'next/navigation';

/** Shorthand /customer/missions/new route redirects to the service booking catalog instead of matching [id]. */
export default function CustomerNewMissionRedirectPage() {
    redirect('/customer/services');
}
