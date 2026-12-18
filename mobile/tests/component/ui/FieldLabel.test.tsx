import React from 'react';
import {describe, expect, test} from 'vitest';
import {screen} from '@testing-library/react';
import {cleanFieldLabel, FieldLabel} from '@/components/ui/FieldLabel';
import {renderWithProviders} from '../_setup/render';

describe('FieldLabel', () => {
    test('strips a trailing marker before adding its own', () => {
        expect(cleanFieldLabel('Tên (bắt buộc)')).toBe('Tên');
        expect(cleanFieldLabel('Email *')).toBe('Email');
    });

    test('renders required star and optional word in the current locale', () => {
        renderWithProviders(
            <>
                <FieldLabel label="Họ tên *" required/>
                <FieldLabel label="Ghi chú" optional/>
            </>,
        );
        expect(screen.getByText('Họ tên')).toBeTruthy();
        expect(screen.getByText('*', {exact: false})).toBeTruthy();
        expect(screen.getByText('(Tuỳ chọn)', {exact: false})).toBeTruthy();
    });

    test('renders nothing without a label', () => {
        const {container} = renderWithProviders(<FieldLabel/>);
        expect(container.textContent).toBe('');
    });
});
