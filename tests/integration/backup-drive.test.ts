import { describe, expect, it } from 'vitest';
import { isOtherDrive } from '../../electron/utils/files';

describe('isOtherDrive', () => {
  const data = 'C:\\Users\\op\\AppData\\Roaming\\WorshipCastBGC';

  it('compares drive letters without caring about case', () => {
    expect(isOtherDrive(data, 'c:\\Backups', 'win32')).toBe(false);
    expect(isOtherDrive(data, 'E:\\', 'win32')).toBe(true);
  });

  it('compares network shares by server and share', () => {
    expect(isOtherDrive(data, '\\\\nas\\church', 'win32')).toBe(true);
    expect(isOtherDrive('\\\\nas\\church\\data', '\\\\NAS\\Church', 'win32')).toBe(false);
    expect(isOtherDrive('\\\\nas\\church\\data', '\\\\nas\\other\\x', 'win32')).toBe(true);
  });
});
