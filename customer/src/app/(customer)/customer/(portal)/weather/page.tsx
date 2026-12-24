import {PageGuard} from '@/components/customer/CustomerLayout';
import {FlightWeatherWorkspace} from '@/components/weather/FlightWeatherWorkspace';

/** Customer › Thời tiết bay: check a site and hour before requesting a flight. */
export default function CustomerWeatherRoutePage() {
    return <PageGuard><FlightWeatherWorkspace/></PageGuard>;
}
