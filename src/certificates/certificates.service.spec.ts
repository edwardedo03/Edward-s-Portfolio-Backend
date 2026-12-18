import { describe, expect, it, vi } from 'vitest';
import { CertificatesService } from './certificates.service.js';

describe('CertificatesService.delete', () => {
  it('preserves the certificate when storage cleanup fails', async () => {
    const deleteCertificate = vi.fn();
    const service = new CertificatesService(
      {
        certificate: {
          findUnique: vi.fn().mockResolvedValue({ id: 12n }),
          delete: deleteCertificate,
        },
      } as never,
      {
        cleanupStorageByCertificate: vi
          .fn()
          .mockRejectedValue(new Error('storage unavailable')),
      } as never,
    );

    await expect(service.delete('12')).rejects.toThrow('storage unavailable');
    expect(deleteCertificate).not.toHaveBeenCalled();
  });
});
