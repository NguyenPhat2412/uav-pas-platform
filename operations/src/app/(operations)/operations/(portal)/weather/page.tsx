import {OperationsPage} from '@/components/layout/OperationsPage';
import {FlightWeatherWorkspace} from '@/components/weather/FlightWeatherWorkspace';

/** Operations › Thời tiết bay: open to every crew role; stations show for STATION_VIEW. */
export default function OperationsWeatherRoutePage() {
    return <OperationsPage permission="MISSION_VIEW" activeResource="weather">
        <FlightWeatherWorkspace showStations/>
    </OperationsPage>;
}
