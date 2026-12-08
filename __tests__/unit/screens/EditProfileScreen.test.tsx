import React from 'react';
import {Text} from 'react-native';
import ReactTestRenderer, {act} from 'react-test-renderer';
import EditProfileScreen from '../../../src/screens/EditProfileScreen';

jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default,
);

type Renderer = ReactTestRenderer.ReactTestRenderer;
type Instance = ReactTestRenderer.ReactTestInstance;

const render = async (element: React.ReactElement) => {
  let renderer!: Renderer;
  await act(async () => {
    renderer = ReactTestRenderer.create(element);
  });
  return renderer;
};

const screenText = (renderer: Renderer) => JSON.stringify(renderer.toJSON());

const labelOf = (node: Instance) =>
  node
    .findAllByType(Text)
    .map(text => ([] as unknown[]).concat(text.props.children).join(''))
    .join('');

const findButton = (renderer: Renderer, title: string) =>
  renderer.root.findAll(
    node =>
      node.props.accessibilityRole === 'button' &&
      typeof node.props.onPress === 'function' &&
      labelOf(node).includes(title),
  )[0];

const pressButton = async (renderer: Renderer, title: string) => {
  const button = findButton(renderer, title);
  await act(async () => {
    button.props.onPress();
  });
};

const typeInto = async (renderer: Renderer, label: string, value: string) => {
  const field = renderer.root.find(
    node =>
      typeof node.type === 'string' &&
      node.props.accessibilityLabel === label &&
      typeof node.props.onChangeText === 'function',
  );
  await act(async () => {
    field.props.onChangeText(value);
  });
};

const baseProps = () => ({
  displayName: 'Gilber Johan',
  email: 'gilber@mail.com',
  onBack: jest.fn(),
});

describe('EditProfileScreen', () => {
  it('menampilkan nama, email, dan inisial pengguna', async () => {
    const renderer = await render(<EditProfileScreen {...baseProps()} />);
    const text = screenText(renderer);
    expect(text).toContain('Edit Profile');
    expect(text).toContain('Gilber Johan');
    expect(text).toContain('gilber@mail.com');
    expect(text).toContain('"GJ"');
  });

  it('tombol Simpan Nama nonaktif sampai nama berubah', async () => {
    const onSaveName = jest.fn();
    const renderer = await render(
      <EditProfileScreen {...baseProps()} onSaveName={onSaveName} />,
    );
    expect(findButton(renderer, 'Save Name').props.disabled).toBe(true);

    await typeInto(renderer, 'Name', 'Gilber J');
    await pressButton(renderer, 'Save Name');
    expect(onSaveName).toHaveBeenCalledWith('Gilber J');
  });

  it('nama kosong tidak bisa disimpan', async () => {
    const onSaveName = jest.fn();
    const renderer = await render(
      <EditProfileScreen {...baseProps()} onSaveName={onSaveName} />,
    );
    await typeInto(renderer, 'Name', '   ');
    await pressButton(renderer, 'Save Name');
    expect(onSaveName).not.toHaveBeenCalled();
  });

  it('ganti password menolak isian kosong dan konfirmasi yang berbeda', async () => {
    const onChangePassword = jest.fn();
    const renderer = await render(
      <EditProfileScreen
        {...baseProps()}
        onChangePassword={onChangePassword}
      />,
    );

    await pressButton(renderer, 'Update Password');
    expect(screenText(renderer)).toContain('Current password is required.');
    expect(screenText(renderer)).toContain('New password is required.');

    await typeInto(renderer, 'Current Password', 'lama');
    await typeInto(renderer, 'New Password', 'baru');
    await typeInto(renderer, 'Confirm New Password', 'beda');
    await pressButton(renderer, 'Update Password');
    expect(screenText(renderer)).toContain('Passwords do not match.');
    expect(onChangePassword).not.toHaveBeenCalled();
  });

  it('ganti password memanggil callback bila isian valid', async () => {
    const onChangePassword = jest.fn();
    const renderer = await render(
      <EditProfileScreen
        {...baseProps()}
        onChangePassword={onChangePassword}
      />,
    );
    await typeInto(renderer, 'Current Password', 'lama');
    await typeInto(renderer, 'New Password', 'baru');
    await typeInto(renderer, 'Confirm New Password', 'baru');
    await pressButton(renderer, 'Update Password');
    expect(onChangePassword).toHaveBeenCalledWith('lama', 'baru');
  });

  it('akun tamu hanya melihat pemberitahuan, tanpa formulir', async () => {
    const renderer = await render(
      <EditProfileScreen {...baseProps()} isGuest />,
    );
    const text = screenText(renderer);
    expect(text).toContain('Guest Account');
    expect(text).not.toContain('Change Password');
    expect(findButton(renderer, 'Save Name')).toBeUndefined();
  });

  it('menampilkan pesan status dari layar induk', async () => {
    const renderer = await render(
      <EditProfileScreen
        {...baseProps()}
        statusMessage="Nama berhasil diubah"
      />,
    );
    expect(screenText(renderer)).toContain('Nama berhasil diubah');
  });

  it('tombol kembali memanggil onBack', async () => {
    const props = baseProps();
    const renderer = await render(<EditProfileScreen {...props} />);
    await act(async () => {
      renderer.root.findByProps({testID: 'edit-profile-back'}).props.onPress();
    });
    expect(props.onBack).toHaveBeenCalledTimes(1);
  });
});
