import * as React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import client from 'src/apolloclient';
import { Customer360 } from './Customer360';

jest.mock('src/apolloclient', () => ({ __esModule: true, default: { query: jest.fn() } }));

const query = client.query as jest.Mock;

beforeEach(() => {
  query.mockReset().mockResolvedValue({ data: { customer360: [] } });
});

test('最初はマスクして問い合わせ、切り替えると解除して問い合わせる', async () => {
  await act(async () => { render(<Customer360 />); });
  expect(query.mock.calls[0][0].variables).toEqual({ masked: true });
  await act(async () => { fireEvent.click(screen.getByRole('checkbox')); });
  expect(query.mock.calls[query.mock.calls.length - 1][0].variables).toEqual({ masked: false });
});

test('累計 5 件以上の顧客にだけ VIP マークを付ける', async () => {
  const customer = (customerId: string, customerName: string, totalOrders: number) =>
    ({ customerId, customerName, totalOrders, lastOrderAt: 0, updatedAt: 0 });
  query.mockResolvedValue({ data: { customer360: [customer('1', 'a***', 5), customer('2', 'b***', 4)] } });
  await act(async () => { render(<Customer360 />); });
  expect(screen.getAllByText('VIP')).toHaveLength(1);
  expect(screen.getByText('a***').textContent).toContain('VIP');
});
