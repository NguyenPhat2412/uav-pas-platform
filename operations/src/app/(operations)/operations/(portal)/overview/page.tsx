import OperationsOverviewPanel from '@/components/dashboard/OperationsOverviewPanel';
import {OperationsHome} from '@/components/dashboard/OperationsHome';

export default function OperationsOverviewRoutePage() {
    return (
        <div className="flex w-full flex-col gap-[1rem]">
            <OperationsHome/>
            <OperationsOverviewPanel/>
        </div>
    );
}
