import {AdminPage} from '@/components/layout/AdminPage';
import {FlightWeatherWorkspace} from '@/components/weather/FlightWeatherWorkspace';

/** Admin › Thời tiết bay: the workspace plus every station's verdict. */
export default function AdminWeatherRoutePage() {
    return <AdminPage title="adminNav.weather" permission="MISSION_VIEW_ALL" activeResource="/admin/weather">
        <FlightWeatherWorkspace showStations/>
    </AdminPage>;
}
