import React from "react";
import { useUi } from "../context/UiContext";

function Fallback({ onRetry }) {
  const { t } = useUi();
  return (
    <div className="page container notfound" role="alert">
      <h1>{t("error.title")}</h1>
      <p className="muted">{t("error.text")}</p>
      <div className="hero__cta">
        <button className="btn btn--primary" onClick={onRetry}>
          {t("error.retry")}
        </button>
        <a className="btn btn--outline" href={`${process.env.PUBLIC_URL || ""}/`}>
          {t("notFound.home")}
        </a>
      </div>
    </div>
  );
}

/**
 * Shows a friendly message instead of a blank screen if a page crashes,
 * e.g. when a lazily loaded page can't be downloaded on a flaky connection.
 */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // eslint-disable-next-line no-console
    console.error("Jogaar crashed:", error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return <Fallback onRetry={() => window.location.reload()} />;
    }
    return this.props.children;
  }
}
