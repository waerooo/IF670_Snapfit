import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import RegisterScreen from '../../../src/screens/RegisterScreen';
import { createUserWithEmailAndPassword } from '../../../src/services/firebase/authService';
import { saveUserDisplayName } from '../../../src/services/firebase/databaseService';

jest.mock('../../../src/services/firebase/authService', () => ({
  createUserWithEmailAndPassword: jest.fn(),
  signInWithEmailAndPassword: jest.fn(),
}));

jest.mock('../../../src/services/firebase/databaseService', () => ({
  saveUserDisplayName: jest.fn(),
}));

const createAccount = jest.mocked(createUserWithEmailAndPassword);
const saveDisplayName = jest.mocked(saveUserDisplayName);

describe('RegisterScreen', () => {
  beforeEach(() => {
    createAccount.mockReset();
    saveDisplayName.mockReset();
  });

  it('requires a nickname before creating an account', async () => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(<RegisterScreen onPressLogin={jest.fn()} />);
    });

    await act(async () => {
      renderer.root.findByProps({ testID: 'register-email' }).props.onChangeText('user@example.com');
      renderer.root.findByProps({ testID: 'register-password' }).props.onChangeText('Secret123!pass');
      renderer.root
        .findByProps({ testID: 'register-confirm-password' })
        .props.onChangeText('Secret123!pass');
    });
    await act(async () => {
      await renderer.root.findByProps({ testID: 'register-submit' }).props.onPress();
    });

    expect(createAccount).not.toHaveBeenCalled();
    expect(
      renderer.root.findByProps({ children: 'Please enter your display name.' }),
    ).toBeTruthy();
  });

  it('limits passwords to 30 characters', async () => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(<RegisterScreen onPressLogin={jest.fn()} />);
    });

    const passwordInput = renderer.root.findByProps({ testID: 'register-password' });
    const confirmPasswordInput = renderer.root.findByProps({
      testID: 'register-confirm-password',
    });
    expect(passwordInput.props.maxLength).toBe(30);
    expect(confirmPasswordInput.props.maxLength).toBe(30);

    const tooLongPassword = `Secret123!${'a'.repeat(21)}`;
    await act(async () => {
      renderer.root
        .findByProps({ testID: 'register-display-name' })
        .props.onChangeText('Snap Player');
      renderer.root.findByProps({ testID: 'register-email' }).props.onChangeText('user@example.com');
      passwordInput.props.onChangeText(tooLongPassword);
      confirmPasswordInput.props.onChangeText(tooLongPassword);
    });
    await act(async () => {
      await renderer.root.findByProps({ testID: 'register-submit' }).props.onPress();
    });

    expect(createAccount).not.toHaveBeenCalled();
    expect(
      renderer.root.findByProps({
        children: 'Password must not exceed 30 characters.',
      }),
    ).toBeTruthy();
  });

  it('rejects mismatched passwords without calling Firebase', async () => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(<RegisterScreen onPressLogin={jest.fn()} />);
    });

    await act(async () => {
      renderer.root
        .findByProps({ testID: 'register-display-name' })
        .props.onChangeText('Snap Player');
      renderer.root.findByProps({ testID: 'register-email' }).props.onChangeText('user@example.com');
      renderer.root.findByProps({ testID: 'register-password' }).props.onChangeText('Secret123!pass');
      renderer.root
        .findByProps({ testID: 'register-confirm-password' })
        .props.onChangeText('Different123!pass');
    });
    await act(async () => {
      await renderer.root.findByProps({ testID: 'register-submit' }).props.onPress();
    });

    expect(createAccount).not.toHaveBeenCalled();
    expect(
      renderer.root.findByProps({ children: 'Passwords do not match.' }),
    ).toBeTruthy();
  });

  it.each([
    ['uppercase', 'secret123!abc'],
    ['lowercase', 'SECRET123!ABC'],
    ['numeric', 'Secret!Password'],
    ['special character', 'Secret123Pass'],
  ])('rejects a password without a %s character', async (_missingCharacter, password) => {
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = ReactTestRenderer.create(<RegisterScreen onPressLogin={jest.fn()} />);
    });

    await act(async () => {
      renderer.root
        .findByProps({ testID: 'register-display-name' })
        .props.onChangeText('Snap Player');
      renderer.root.findByProps({ testID: 'register-email' }).props.onChangeText('user@example.com');
      renderer.root.findByProps({ testID: 'register-password' }).props.onChangeText(password);
      renderer.root
        .findByProps({ testID: 'register-confirm-password' })
        .props.onChangeText(password);
    });
    await act(async () => {
      await renderer.root.findByProps({ testID: 'register-submit' }).props.onPress();
    });

    expect(createAccount).not.toHaveBeenCalled();
    expect(
      renderer.root.findByProps({
        children:
          'Password must contain uppercase, lowercase, a number, and a special character.',
      }),
    ).toBeTruthy();
  });

  it('creates an account and saves the trimmed nickname to the user profile', async () => {
    createAccount.mockResolvedValue({ user: { uid: 'user-1' } } as never);
    let renderer!: ReactTestRenderer.ReactTestRenderer;
    const onRegistrationComplete = jest.fn();
    const thirtyCharacterPassword = `Secret123!${'a'.repeat(20)}`;
    await act(async () => {
      renderer = ReactTestRenderer.create(
        <RegisterScreen
          onPressLogin={jest.fn()}
          onRegistrationComplete={onRegistrationComplete}
        />,
      );
    });

    await act(async () => {
      renderer.root
        .findByProps({ testID: 'register-display-name' })
        .props.onChangeText('  Snap Player  ');
      renderer.root.findByProps({ testID: 'register-email' }).props.onChangeText(' user@example.com ');
      renderer.root.findByProps({ testID: 'register-password' }).props.onChangeText(thirtyCharacterPassword);
      renderer.root
        .findByProps({ testID: 'register-confirm-password' })
        .props.onChangeText(thirtyCharacterPassword);
    });
    await act(async () => {
      await renderer.root.findByProps({ testID: 'register-submit' }).props.onPress();
    });

    expect(createAccount).toHaveBeenCalledWith('user@example.com', thirtyCharacterPassword);
    expect(saveDisplayName).toHaveBeenCalledWith('user-1', 'Snap Player');
    expect(onRegistrationComplete).toHaveBeenCalledWith(
      'user-1',
      'user@example.com',
      'Snap Player',
    );
  });
});
