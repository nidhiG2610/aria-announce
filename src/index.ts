import { announce as _announce, clear, destroy } from './announcer';
import { AnnounceFunction, AnnounceOptions } from './types';

const announce: AnnounceFunction = (message: string, options?: AnnounceOptions) => {
  _announce(message, options);
};

announce.polite = (message: string) => _announce(message, { politeness: 'polite' });
announce.assertive = (message: string) => _announce(message, { politeness: 'assertive' });
announce.clear = clear;
announce.destroy = destroy;

export { announce };
export type { AnnounceOptions, AnnounceFunction } from './types';
