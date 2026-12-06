// @vitest-environment jsdom
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, describe, expect, it} from 'vitest';
import {TrendChart} from '@/components/dashboard/analytics/AdminTrendChart';
import {
    buildMonotoneSplinePath,
    ChartTooltip,
    Delta,
    Legend,
    niceTicks,
    seriesColors,
    type Series,
} from '@/components/dashboard/analytics/AdminChartPrimitives';

describe('AdminChartPrimitives & TrendChart full branch coverage', () => {
    afterEach(cleanup);

    it('covers buildMonotoneSplinePath (0, 1, flat, steep h>3, duplicate x) and niceTicks (integer & non-integer)', () => {
        expect(buildMonotoneSplinePath([])).toBe('');
        expect(buildMonotoneSplinePath([{x: 5, y: 10}])).toBe('M5.0,10.0');
        // Flat segment (m === 0), duplicate x (dx === 0), and steep jump (h > 3)
        const path = buildMonotoneSplinePath([
            {x: 0, y: 10},
            {x: 10, y: 10},
            {x: 10, y: 10},
            {x: 11, y: 1000},
            {x: 12, y: 1001},
            {x: 20, y: 500},
        ]);
        expect(path).toContain('C');

        expect(niceTicks(0, true)).toEqual([0, 1]);
        expect(niceTicks(0.4, false).length).toBeGreaterThan(1);
        expect(niceTicks(100, true).at(-1)).toBeGreaterThanOrEqual(100);
    });

    it('covers ChartTooltip, Legend (solid + dashed), and Delta (flat, good/bad, zero previous with/without formatDiff)', () => {
        const series: Series[] = [
            {key: 'a', label: 'A', color: seriesColors.blue, values: [10]},
            {key: 'b', label: 'B', color: seriesColors.orange, values: [undefined as unknown as number], dashed: true},
        ];

        const {rerender} = render(
            <div>
                <ChartTooltip label="Day 1" series={series} index={0} format={v => `${v}u`} leftPct={50}/>
                <Legend items={[{label: 'Solid', color: '#000'}, {label: 'Dashed', color: '#c00', dashed: true}]}/>
                <Delta current={5} previous={5} label="same"/>
                <Delta current={10} previous={5} higherIsBetter label="up-good"/>
                <Delta current={10} previous={5} higherIsBetter={false} label="up-bad"/>
                <Delta current={2} previous={5} higherIsBetter label="down-bad"/>
                <Delta current={3} previous={0} suffix="%" label="zero-prev-suffix"/>
                <Delta current={4} previous={0} formatDiff={v => `+${v} items`} label="zero-prev-fmt"/>
            </div>,
        );
        expect(screen.getByRole('tooltip').textContent).toContain('10u');
        expect(screen.getByText('same')).toBeTruthy();
        expect(screen.getByText('+4 items')).toBeTruthy();
        expect(screen.getByText('3%')).toBeTruthy();
        rerender(<Delta current={0} previous={0} label="flat"/>);
    });

    it('covers TrendChart in bars (short/medium/long labels, zero-total days, hover/leave), area (1-point, multi-point, mousemove/leave, dashed), and matrix modes', () => {
        const series2: Series[] = [
            {key: 's1', label: 'Primary', color: seriesColors.blue, values: [10, 0, 25]},
            {key: 's2', label: 'Secondary', color: seriesColors.orange, values: [5, 0, 15], dashed: true},
        ];

        // 1. Bars mode with 3 labels (count <= 10) + hover & mouseLeave
        const {container, rerender} = render(
            <TrendChart labels={['D1', 'D2', 'D3']} series={series2} ariaLabel="Bars chart" mode="bars"/>,
        );
        const barSlots = container.querySelectorAll('.group');
        fireEvent.mouseEnter(barSlots[0]);
        expect(screen.getByRole('tooltip')).toBeTruthy();
        fireEvent.mouseLeave(barSlots[0].parentElement!);
        expect(screen.queryByRole('tooltip')).toBeNull();

        // 2. Bars mode with 20 labels (10 < count <= 35) and 40 labels (count > 35)
        const labels20 = Array.from({length: 20}, (_, i) => `D${i + 1}`);
        const s20: Series[] = [{key: 'k', label: 'K', color: seriesColors.blue, values: labels20.map((_, i) => i)}];
        rerender(<TrendChart labels={labels20} series={s20} ariaLabel="Bars 20" mode="bars"/>);

        const labels40 = Array.from({length: 40}, (_, i) => `D${i + 1}`);
        const s40: Series[] = [{key: 'k', label: 'K', color: seriesColors.blue, values: labels40.map((_, i) => i)}];
        rerender(<TrendChart labels={labels40} series={s40} ariaLabel="Bars 40" mode="bars"/>);

        // 3. Area mode with 1 point (count <= 1) and empty series fallback
        rerender(<TrendChart labels={['Only']} series={[]} ariaLabel="Area empty" mode="area"/>);
        rerender(<TrendChart labels={['Only']} series={[{key: 'x', label: 'X', color: seriesColors.blue, values: [7]}]} ariaLabel="Area 1" mode="area"/>);

        // 4. Area mode with 3 points -> mouseMove triggers tooltip & hover dots, mouseLeave hides
        rerender(<TrendChart labels={['D1', 'D2', 'D3']} series={series2} ariaLabel="Area 3" mode="area"/>);
        const areaCanvas = container.querySelector('svg')!.parentElement!;
        areaCanvas.getBoundingClientRect = () => ({left: 0, width: 200, top: 0, height: 100, right: 200, bottom: 100, x: 0, y: 0, toJSON: () => {}});
        fireEvent.mouseMove(areaCanvas, {clientX: 100});
        expect(screen.getByRole('tooltip')).toBeTruthy();
        fireEvent.mouseLeave(areaCanvas);
        expect(screen.queryByRole('tooltip')).toBeNull();

        // 5. Matrix mode
        rerender(<TrendChart labels={['D1', 'D2', 'D3']} series={series2} ariaLabel="Matrix" mode="matrix"/>);
        expect(screen.getByLabelText('Matrix')).toBeTruthy();
    });
});
