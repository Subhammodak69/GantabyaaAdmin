import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import DragDropUpload from './DragDropUpload';
import { uploadFile } from '../../utils/apiCall';

jest.mock('../../utils/apiCall', () => ({
  uploadFile: jest.fn(),
}));

describe('DragDropUpload', () => {
  beforeEach(() => {
    uploadFile.mockReset();
  });

  it('rejects a video when the field accepts images only', () => {
    render(<DragDropUpload accept="image/*" onChange={jest.fn()} />);

    const input = document.querySelector('input[type="file"]');
    fireEvent.change(input, {
      target: {
        files: [new File(['video'], 'banner.mp4', { type: 'video/mp4' })],
      },
    });

    expect(screen.getByText('Please select an image file.')).toBeTruthy();
    expect(uploadFile).not.toHaveBeenCalled();
  });

  it('uploads a video when the field accepts videos', async () => {
    uploadFile.mockResolvedValue({ url: 'https://cdn.example/banner.mp4' });
    const onChange = jest.fn();
    render(<DragDropUpload accept="video/*" onChange={onChange} />);

    const input = document.querySelector('input[type="file"]');
    const videoFile = new File(['video'], 'banner.mp4', { type: 'video/mp4' });
    fireEvent.change(input, { target: { files: [videoFile] } });

    await waitFor(() => expect(uploadFile).toHaveBeenCalledWith(videoFile));
    expect(onChange).toHaveBeenCalledWith(
      'https://cdn.example/banner.mp4',
      { url: 'https://cdn.example/banner.mp4' },
      videoFile,
    );
  });
});
