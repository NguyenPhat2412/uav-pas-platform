// @vitest-environment jsdom
import {useState} from 'react';
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {TrainingCourseFormModal} from '@/components/training/editor/TrainingCourseFormModal';
import {emptyTrainingDocumentDraft} from '@/forms/training-form';
import type {TrainingDocument, UpsertTrainingDocumentPayload} from '@/types/training.types';

const draft = (over: Partial<UpsertTrainingDocumentPayload> = {}): UpsertTrainingDocumentPayload => ({
    ...emptyTrainingDocumentDraft('OPERATIONS'),
    title: 'An toàn bay',
    summary: 'Tóm tắt',
    checklistSteps: [],
    ...over,
});

function Form({initial, onSubmit}: {initial: UpsertTrainingDocumentPayload; onSubmit: (payload: UpsertTrainingDocumentPayload) => void}) {
    const [state, setState] = useState(initial);
    return (
        <TrainingCourseFormModal
            editingDoc={{code: initial.code} as TrainingDocument}
            formState={state}
            onChangeForm={setState}
            fieldErrors={{category: 'Mã chuyên đề quá dài'}}
            error={null}
            isSaving={false}
            onClose={() => undefined}
            onSubmit={onSubmit}
        />
    );
}

describe('TrainingCourseFormModal', () => {
    afterEach(cleanup);

    it('keeps the spaces and new lines typed into the checklist and cleans them on save', () => {
        const onSubmit = vi.fn();
        render(<Form initial={draft()} onSubmit={onSubmit}/>);
        const box = screen.getAllByRole('textbox').at(-1) as HTMLTextAreaElement;
        for (const typed of ['Kiểm ', 'Kiểm tra', 'Kiểm tra\n', 'Kiểm tra\n\nĐo gió ']) {
            fireEvent.change(box, {target: {value: typed}});
            expect(box.value).toBe(typed);
        }
        fireEvent.click(screen.getByRole('button', {name: 'Cập nhật SOP'}));
        expect(onSubmit.mock.calls[0][0].checklistSteps).toEqual(['Kiểm tra', 'Đo gió']);
    });

    it('shows the real level of older courses, the category error and lets a course be hidden', () => {
        const onSubmit = vi.fn();
        render(<Form initial={draft({level: 'MANDATORY'})} onSubmit={onSubmit}/>);
        expect(screen.getByDisplayValue('MANDATORY (Trọng yếu)')).toBeTruthy();
        expect(screen.getByText('Mã chuyên đề quá dài')).toBeTruthy();
        fireEvent.click(screen.getByLabelText(/Hiện cho học viên/));
        expect(screen.getByText('Tài liệu đang ẩn với học viên.')).toBeTruthy();
        fireEvent.click(screen.getByRole('button', {name: 'Cập nhật SOP'}));
        expect(onSubmit.mock.calls[0][0]).toMatchObject({level: 'MANDATORY', active: false});
    });
});
