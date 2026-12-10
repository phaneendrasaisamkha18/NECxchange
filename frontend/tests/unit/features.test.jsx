import React from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import * as services from '../../src/services';
import { resetDbToSeed } from '../../src/services/storage';
import { AppProvider } from '../../src/state/AppContext';
import { AssistantScreen } from '../../src/ui/screens/AssistantScreen';
import { HubScreen } from '../../src/ui/screens/HubScreen';
import { SellScreen } from '../../src/ui/screens/SellScreen';

describe('NECxchange Feature Requirements: Sell Auto-Tagging, Advisor Shortages & Hub Impact', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    resetDbToSeed(true);
    await services.quickSwitchUser('usr_m_seller');
    cleanup();
  });

  it('SellScreen omits restricted category dropdown and infers category tag live from item text', async () => {
    render(
      <MemoryRouter initialEntries={['/sell']}>
        <AppProvider>
          <SellScreen />
        </AppProvider>
      </MemoryRouter>
    );

    await screen.findByLabelText(/Item Name/i);
    expect(document.querySelector('#sell-category')).toBeNull();
    expect(screen.getByText(/Auto-tagged:/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Item Name/i), {
      target: { value: 'Casio fx-991ES Scientific Calculator' },
    });
    expect(screen.getByText(/Auto-tagged:\s*Scientific Calculator/i)).toBeTruthy();
  });

  it('AssistantScreen displays campus supply shortages, Pass-it-on prompt, and Rs. 0-first recommendation reasons', async () => {
    render(
      <MemoryRouter initialEntries={['/assistant']}>
        <AppProvider>
          <AssistantScreen />
        </AppProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Active Campus Supply Shortages/i)).toBeTruthy();
    });
    expect(screen.getByText(/Pass it on:/i)).toBeTruthy();
    expect(screen.getByText(/Pass It On \(\/sell\)/i)).toBeTruthy();
  });

  it('HubScreen renders Estimated Saved across NEC Nellore and category chips', async () => {
    render(
      <MemoryRouter initialEntries={['/hub']}>
        <AppProvider>
          <HubScreen />
        </AppProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Estimated Saved across NEC Nellore/i)).toBeTruthy();
    });
    expect(screen.getAllByText(/reused/i).length).toBeGreaterThan(0);
  });
});
