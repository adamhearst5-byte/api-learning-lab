import { afterEach, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Terms, Glossary } from '../src/learning/Terms';
afterEach(cleanup);

it('keeps the original text and gives priority to long terms and first mentions', () => {
  const text = 'A request ID links one exchange. Request IDs differ. An API can call other APIs.';
  const { container } = render(<Terms text={text} />);
  expect(container.textContent).toBe(text);
  expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['request ID', 'API']);
});
it('opens a keyboard-accessible definition and dismisses with Escape or an outside tap', async () => {
  const user = userEvent.setup();
  render(
    <p>
      <Terms text="Find the endpoint." />
    </p>,
  );
  const button = screen.getByRole('button', { name: 'endpoint' });
  await user.tab();
  expect(document.activeElement).toBe(button);
  expect(screen.getByText(/particular address/)).toBeTruthy();
  await user.tab();
  const link = screen.getByRole('link', { name: 'Open glossary' });
  expect(document.activeElement).toBe(link);
  expect(link.getAttribute('href')).toBe('/learn/glossary?q=Endpoint');
  await user.keyboard('{Escape}');
  expect(document.activeElement).toBe(button);
  expect(screen.queryByText(/particular address/)).toBeNull();
  await user.click(button);
  expect(screen.getByText(/particular address/)).toBeTruthy();
  fireEvent.pointerDown(document.body);
  expect(screen.queryByText(/particular address/)).toBeNull();
});
it('searches examples as well as headings and recovers after an empty result', async () => {
  const user = userEvent.setup();
  render(<Glossary />);
  const search = screen.getByRole('textbox', { name: 'Search glossary' });
  await user.type(search, 'credits');
  expect(screen.getByRole('heading', { name: 'JSON' })).toBeTruthy();
  await user.type(search, 'xyz');
  expect(screen.queryAllByRole('article')).toHaveLength(0);
  await user.click(screen.getByRole('button', { name: 'Clear search' }));
  expect(screen.getAllByRole('article').length).toBeGreaterThan(30);
});

it('keeps trace hints accessible inside the dialog and consumes Escape before it closes the trace', async () => {
  const user = userEvent.setup();
  render(
    <dialog open>
      <Terms text="Correlation ID" />
    </dialog>,
  );
  const trigger = screen.getByRole('button', { name: 'Correlation ID' });
  await user.click(trigger);
  const link = screen.getByRole('link', { name: 'Open glossary' });
  expect(link.closest('dialog')).toBe(screen.getByRole('dialog'));
  expect(link.getAttribute('target')).toBe('_blank');
  await user.tab();
  expect(document.activeElement).toBe(link);
  expect(fireEvent.keyDown(link, { key: 'Escape' })).toBe(false);
  expect(screen.queryByRole('link')).toBeNull();
  expect(document.activeElement).toBe(trigger);
});
