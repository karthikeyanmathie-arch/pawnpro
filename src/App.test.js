import React from 'react';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import App from './App';

test('renders welcome message', () => {
  render(<App />);
  const welcomeElement = screen.getByText(/Welcome to PawnPro/i);
  expect(welcomeElement).toBeInTheDocument();
});

test('renders description', () => {
  render(<App />);
  const descriptionElement = screen.getByText(/Front end web application using React/i);
  expect(descriptionElement).toBeInTheDocument();
});

test('renders features section', () => {
  render(<App />);
  const featuresElement = screen.getByText(/Features:/i);
  expect(featuresElement).toBeInTheDocument();
});

test('renders feature list items', () => {
  render(<App />);
  const reactFeature = screen.getByText(/React-based frontend/i);
  const modernFeature = screen.getByText(/Modern web application/i);
  const responsiveFeature = screen.getByText(/Responsive design/i);
  const extensibleFeature = screen.getByText(/Easy to extend/i);
  
  expect(reactFeature).toBeInTheDocument();
  expect(modernFeature).toBeInTheDocument();
  expect(responsiveFeature).toBeInTheDocument();
  expect(extensibleFeature).toBeInTheDocument();
});