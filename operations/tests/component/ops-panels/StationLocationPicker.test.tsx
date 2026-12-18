// @vitest-environment jsdom
import React from 'react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {StationLocationPicker} from '@/components/station/StationLocationPicker';

let mapClickCb: ((ev: { latlng: { lat: number; lng: number } }) => void) | undefined;
let markerDragCb: (() => void) | undefined;
let markerLatLng = {lat: 16.0544, lng: 108.2022};

vi.mock('leaflet/dist/leaflet.css', () => ({}));
vi.mock('leaflet', () => {
    const mapObj = {
        setView: vi.fn().mockReturnThis(),
        on: vi.fn((ev: string, cb: (e: { latlng: { lat: number; lng: number } }) => void) => {
            if (ev === 'click') mapClickCb = cb;
            return mapObj;
        }),
        remove: vi.fn(),
        invalidateSize: vi.fn(),
        getBounds: () => ({pad: () => ({contains: () => false})}),
        panTo: vi.fn(),
    };
    const markerObj = {
        addTo: vi.fn().mockReturnThis(),
        on: vi.fn((ev: string, cb: () => void) => {
            if (ev === 'dragend') markerDragCb = cb;
            return markerObj;
        }),
        getLatLng: () => markerLatLng,
        setLatLng: vi.fn(),
        remove: vi.fn(),
    };
    return {
        map: vi.fn(() => mapObj),
        tileLayer: vi.fn(() => ({addTo: vi.fn().mockReturnThis(), remove: vi.fn()})),
        divIcon: vi.fn(() => ({})),
        marker: vi.fn(() => markerObj),
    };
});

vi.mock('@/providers/I18nContext', () => ({
    useI18n: () => ({t: (key: string) => key}),
}));

describe('components/station/StationLocationPicker', () => {
    afterEach(() => {
        cleanup();
        mapClickCb = undefined;
        markerDragCb = undefined;
    });

    it('picks coordinates on map click, updates on pin dragend, and clears coordinates via button', async () => {
        const onChange = vi.fn();
        const {rerender} = render(<StationLocationPicker latitude="" longitude="" onChange={onChange}/>);

        expect(screen.getByText('opsAssets.station.locationPickerHint')).toBeTruthy();
        await waitFor(() => expect(mapClickCb).toBeDefined());

        mapClickCb?.({latlng: {lat: 21.0285123, lng: 105.8048456}});
        expect(onChange).toHaveBeenCalledWith('21.028512', '105.804846');

        rerender(<StationLocationPicker latitude="21.028512" longitude="105.804846" onChange={onChange}/>);
        expect(screen.getByTestId('station-coords-pill').textContent).toContain('21.02851, 105.80485');
        await waitFor(() => expect(markerDragCb).toBeDefined());

        markerLatLng = {lat: 16.05441, lng: 108.20222};
        markerDragCb?.();
        expect(onChange).toHaveBeenCalledWith('16.054410', '108.202220');

        fireEvent.click(screen.getByRole('button', {name: 'opsAssets.station.clearCoordinates'}));
        expect(onChange).toHaveBeenLastCalledWith('', '');
    });
});
