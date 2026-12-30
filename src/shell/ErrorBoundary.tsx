import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button } from '@brewflocktechnologies-ui/react-components';

interface Props {
  readonly children: ReactNode;
  /** Say which part of the app failed, e.g. "this page". */
  readonly what?: string;
}

interface State {
  readonly failed: boolean;
}

/**
 * Catches an error thrown while rendering below it, so one broken page shows a message with a way out instead of a
 * blank screen. It does not catch errors in event handlers or async code; those are handled where they happen.
 */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('The screen failed to render', error, info.componentStack);
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="grid place-items-center p-xl">
        <div className="flex max-w-md flex-col items-start gap-m">
          <h2 className="m-0 text-400 font-semibold text-foreground-1">Something went wrong</h2>
          <p className="m-0 text-foreground-3">
            {`We could not show ${this.props.what ?? 'this screen'}. Your data is safe. Try again, or reload the page if it keeps happening.`}
          </p>
          <div className="flex gap-s">
            <Button type="button" onClick={() => this.setState({ failed: false })}>
              Try again
            </Button>
            <Button type="button" variant="secondary" onClick={() => window.location.reload()}>
              Reload page
            </Button>
          </div>
        </div>
      </div>
    );
  }
}
