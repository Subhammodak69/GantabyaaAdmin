import React from 'react';
import { ArrowLeft, Check } from 'lucide-react';

const ManagementWizardPage = ({
  title,
  description,
  icon: Icon,
  onClose,
  closeLabel = 'Back',
  footer,
  steps,
  currentStep,
  onStepChange,
  children,
}) => {
  const activeStep = steps?.find((step) => step.id === currentStep);
  const hasStepLayout = Boolean(steps?.length && activeStep && onStepChange);

  return (
    <div className="flex min-h-[calc(100vh-6rem)] w-full flex-col">
    <header className="mb-2 flex flex-wrap items-center justify-between gap-4 border-b border-border/70 px-1 py-3">
      <div className="flex min-w-0 items-center gap-3">
        {Icon && (
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-success-soft">
            <Icon size={18} className="text-success" />
          </span>
        )}
        <div>
          <h1 className="text-lg font-semibold text-content">{title}</h1>
          {description && <p className="text-xs text-content-subtle">{description}</p>}
        </div>
      </div>
      <button
        type="button"
        onClick={onClose}
        className="border inline-flex shrink-0 items-center gap-2 rounded-xl border-border px-3 py-2 text-sm font-medium text-content-muted hover:bg-surface-muted transition-colors duration-150 ease-out"
      >
        <ArrowLeft className="h-4 w-4" />
        <span className="sm:hidden">Back</span>
        <span className="hidden sm:inline">{closeLabel}</span>
      </button>
    </header>
    <main className="flex-1 py-3">
      {hasStepLayout ? (
        <div className="mx-auto grid w-full max-w-6xl gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8">
          <aside className="min-w-0">
            <div className="mb-5 lg:hidden">
              <div className="mb-2 flex items-center justify-between text-xs font-semibold text-content-subtle">
                <span>Step {currentStep} of {steps.length}</span>
                <span>{activeStep.label}</span>
              </div>
              <div
                className="h-1.5 overflow-hidden rounded-full bg-surface-muted"
                role="progressbar"
                aria-label={`${title} progress`}
                aria-valuemin={1}
                aria-valuemax={steps.length}
                aria-valuenow={currentStep}
              >
                <div
                  className="h-full rounded-full bg-primary transition-[width]"
                  style={{ width: `${(currentStep / steps.length) * 100}%` }}
                />
              </div>
            </div>
            <nav aria-label={`${title} steps`} className="hidden lg:block">
              <p className="text-[11px] font-bold uppercase tracking-wider text-content-subtle">Setup</p>
              <ol className="mt-4 space-y-1">
                {steps.map((step) => {
                  const isComplete = step.id < currentStep;
                  const isCurrent = step.id === currentStep;
                  return (
                    <li key={step.id}>
                      <button
                        type="button"
                        aria-current={isCurrent ? 'step' : undefined}
                        disabled={!isComplete}
                        onClick={() => isComplete && onStepChange(step.id)}
                        className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors duration-150 ease-out ${
                          isCurrent
                            ? 'bg-primary text-inverse'
                            : isComplete
                            ? 'text-success hover:bg-success-soft'
                            : 'text-content-subtle'
                        } ${!isComplete ? 'cursor-default disabled:opacity-100' : 'cursor-pointer'}`}
                      >
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                            isCurrent
                              ? 'bg-primary text-inverse'
                              : isComplete
                              ? 'bg-success-soft text-success'
                              : 'bg-surface-muted text-content-subtle'
                          }`}
                        >
                          {isComplete ? <Check className="h-4 w-4" /> : step.id}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold">{step.label}</span>
                          <span className={`mt-0.5 block text-[11px] leading-4 ${isCurrent ? 'text-inverse' : 'text-content-subtle'}`}>
                            {step.description}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </nav>
          </aside>
          <section className="min-w-0">
            <div className="mb-5 border-b border-border/70 pb-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                Step {String(currentStep).padStart(2, '0')} / {String(steps.length).padStart(2, '0')}
              </p>
              <h2 className="mt-1 text-xl font-bold text-content">{activeStep.label}</h2>
              <p className="mt-1 text-sm text-content-subtle">{activeStep.description}</p>
            </div>
            {children}
          </section>
        </div>
      ) : children}
    </main>
    {footer && <footer className="border-t border-border/70 px-1 py-4">{footer}</footer>}
    </div>
  );
};

export default ManagementWizardPage;
