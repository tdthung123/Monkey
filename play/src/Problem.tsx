import { Component, type ReactNode } from 'react';

import { goButton } from './styles';

interface Props {
  path: string;
  children: ReactNode;
}
interface State {
  broken: boolean;
  path: string;
}

/** Something broke: a friendly page instead of an empty one. Progress is not touched. */
export class Problem extends Component<Props, State> {
  override state: State = { broken: false, path: this.props.path };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  /** Another page may well work. */
  static getDerivedStateFromProps({ path }: Props, state: State) {
    return path === state.path ? null : { broken: false, path };
  }
  override render() {
    if (!this.state.broken) return this.props.children;
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-5 rounded-child bg-white p-8 text-center shadow-xl">
        <img src="./icon.svg" alt="" className="size-28" />
        <p className="font-black text-2xl">Ôi, Mina vấp ngã rồi! Mình thử lại nhé.</p>
        <button
          type="button"
          onClick={() => {
            window.location.hash = '#/';
            window.location.reload();
          }}
          className={goButton}
        >
          Về nhà
        </button>
      </div>
    );
  }
}
