import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import HomeScreen from '../../../src/screens/HomeScreen';

describe('HomeScreen', () => {
  it('provides actions to open profile, statistics, settings, and start gameplay', async () => {
    const onOpenProfile = jest.fn();
    const onStartGame = jest.fn();
    const onOpenSetting = jest.fn();
    const onOpenStatistics = jest.fn();
    let renderer!: ReactTestRenderer.ReactTestRenderer;

    await act(async () => {
      renderer = ReactTestRenderer.create(
        <HomeScreen
          email="player@example.com"
          onOpenProfile={onOpenProfile}
          onStartGame={onStartGame}
          onOpenSetting={onOpenSetting}
          onOpenStatistics={onOpenStatistics}
        />,
      );
    });

    act(() => renderer.root.findByProps({ testID: 'menu-profile' }).props.onPress());
    act(() => renderer.root.findByProps({ testID: 'menu-play' }).props.onPress());
    act(() => renderer.root.findByProps({ testID: 'menu-settings' }).props.onPress());
    act(() => renderer.root.findByProps({ testID: 'menu-statistics' }).props.onPress());

    expect(onOpenProfile).toHaveBeenCalledTimes(1);
    expect(onStartGame).toHaveBeenCalledTimes(1);
    expect(onOpenSetting).toHaveBeenCalledTimes(1);
    expect(onOpenStatistics).toHaveBeenCalledTimes(1);
  });
});
