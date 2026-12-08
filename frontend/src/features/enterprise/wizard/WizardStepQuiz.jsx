import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useI18n } from '../../../shared/i18n/useI18n.js'

function RequiredMark() {
    return <span className="text-rose-500 ml-0.5">*</span>;
}

export default function WizardStepQuiz({
    state,
    onChange,
    stepError,
    onBack,
    onNext,
}) {
    const { t } = useI18n();
    const questions = state.screeningQuestions || [];

    const updateQuestion = (index, patch) => {
        const next = questions.map((item, idx) => (idx === index ? { ...item, ...patch } : item));
        onChange({ screeningQuestions: next });
    };

    const addQuestion = () => {
        onChange({
            screeningQuestions: [
                ...questions,
                {
                    id: `sq_${Date.now()}`,
                    prompt: '',
                    type: 'SINGLE_CHOICE',
                    options: ['Option 1', 'Option 2'],
                    required: true,
                },
            ],
        });
    };

    const removeQuestion = (index) => {
        onChange({
            screeningQuestions: questions.filter((_, idx) => idx !== index),
        });
    };

    const updateOption = (qIndex, optIndex, value) => {
        const target = questions[qIndex];
        const nextOpts = [...(target.options || [])];
        nextOpts[optIndex] = value;
        updateQuestion(qIndex, { options: nextOpts });
    };

    const addOption = (qIndex) => {
        const target = questions[qIndex];
        const nextOpts = [...(target.options || []), `Option ${(target.options?.length || 0) + 1}`];
        updateQuestion(qIndex, { options: nextOpts });
    };

    const removeOption = (qIndex, optIndex) => {
        const target = questions[qIndex];
        const nextOpts = (target.options || []).filter((_, idx) => idx !== optIndex);
        updateQuestion(qIndex, { options: nextOpts });
    };

    return (
        <div className="space-y-6">
            <section className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h2 className="text-lg font-bold text-slate-900">
                            {t('Quick screening quiz')}
                        </h2>
                        <p className="text-sm text-slate-600 mt-1">
                            {t('Optional short questions candidates answer before starting the Job Experience.')}
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={addQuestion}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                        <Plus className="w-3.5 h-3.5" />
                        {t('Add question')}
                    </button>
                </div>

                {questions.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">
                        {t('No screening questions added yet. You can add questions or continue to Preview & publish.')}
                    </div>
                ) : (
                    <div className="space-y-4">
                        {questions.map((question, qIndex) => (
                            <div
                                key={question.id || qIndex}
                                className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                                        {t('Question')} #{qIndex + 1}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => removeQuestion(qIndex)}
                                        className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:text-rose-700"
                                        aria-label={t('Remove question')}
                                    >
                                        <Trash2 className="w-3.5 h-3.5" />
                                        {t('Remove')}
                                    </button>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                                    <div className="md:col-span-3">
                                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                                            {t('Question')}
                                            <RequiredMark />
                                        </label>
                                        <input
                                            type="text"
                                            value={question.prompt || ''}
                                            onChange={(e) => updateQuestion(qIndex, { prompt: e.target.value })}
                                            placeholder={t('e.g. How many years of experience do you have with SQL?')}
                                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                                            {t('Answer type')}
                                        </label>
                                        <select
                                            value={question.type || 'SINGLE_CHOICE'}
                                            onChange={(e) => {
                                                const nextType = e.target.value;
                                                updateQuestion(qIndex, {
                                                    type: nextType,
                                                    options:
                                                        nextType === 'SINGLE_CHOICE'
                                                            ? (question.options?.length ? question.options : ['Option 1', 'Option 2'])
                                                            : [],
                                                });
                                            }}
                                            className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
                                        >
                                            <option value="SINGLE_CHOICE">{t('Single choice')}</option>
                                            <option value="TEXT">{t('Short text')}</option>
                                        </select>
                                    </div>
                                </div>

                                {question.type === 'SINGLE_CHOICE' && (
                                    <div className="space-y-2 pt-1">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-semibold text-slate-700">
                                                {t('Choices')}
                                                <RequiredMark />
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => addOption(qIndex)}
                                                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                                            >
                                                + {t('Add option')}
                                            </button>
                                        </div>
                                        <div className="space-y-2">
                                            {(question.options || []).map((opt, optIdx) => (
                                                <div key={optIdx} className="flex items-center gap-2">
                                                    <input
                                                        type="text"
                                                        value={opt}
                                                        onChange={(e) => updateOption(qIndex, optIdx, e.target.value)}
                                                        placeholder={`${t('Option')} ${optIdx + 1}`}
                                                        className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
                                                    />
                                                    {(question.options || []).length > 2 && (
                                                        <button
                                                            type="button"
                                                            onClick={() => removeOption(qIndex, optIdx)}
                                                            className="text-xs text-slate-400 hover:text-rose-600 px-1.5"
                                                            aria-label={t('Remove option')}
                                                        >
                                                            ✕
                                                        </button>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 pt-1">
                                    <input
                                        type="checkbox"
                                        checked={question.required !== false}
                                        onChange={(e) => updateQuestion(qIndex, { required: e.target.checked })}
                                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                    />
                                    {t('Required')}
                                </label>
                            </div>
                        ))}
                    </div>
                )}

                {stepError && (
                    <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                        {t(stepError)}
                    </div>
                )}
            </section>

            <div className="flex items-center justify-between">
                <button
                    type="button"
                    onClick={onBack}
                    className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                    {t('Back')}
                </button>
                <button
                    type="button"
                    onClick={onNext}
                    className="px-5 py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700"
                >
                    {t('Continue to preview')}
                </button>
            </div>
        </div>
    );
}
