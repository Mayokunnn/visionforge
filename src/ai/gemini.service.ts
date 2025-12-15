/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-return */
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI } from '@google/genai';

@Injectable()
export class GeminiService {
  private readonly logger = new Logger(GeminiService.name);
  private readonly ai: GoogleGenAI;
  private readonly modelName: string;

  constructor(private readonly configService: ConfigService) {
    const apiKey = this.configService.get<string>('gemini.apiKey');
    if (!apiKey) {
      this.logger.warn('GEMINI_API_KEY not configured. Using empty key.');
    }
    this.ai = new GoogleGenAI({ apiKey });
    this.modelName =
      this.configService.get<string>('gemini.model') ?? 'gemini-2.0-flash-exp';
  }

  /**
   * Chat with Gemini - general conversation
   */
  async chat(prompt: string): Promise<string> {
    try {
      const response = await this.ai.models.generateContent({
        model: this.modelName,
        contents: prompt,
      });
      return response.text ?? '';
    } catch (error) {
      this.logger.error('Chat error:', error);
      throw new Error('Failed to chat with Gemini');
    }
  }

  /**
   * Analyze an image using Gemini Vision
   */
  async analyzeImage(
    imageUrl: string,
    prompt: string = 'Analyze this image in detail',
  ): Promise<string> {
    try {
      // Fetch image as base64
      const imageData = await this.fetchImageAsBase64(imageUrl);

      const response = await this.ai.models.generateContent({
        model: this.modelName,
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inlineData: {
                  data: imageData.base64,
                  mimeType: imageData.mimeType,
                },
              },
            ],
          },
        ],
      });

      return response.text ?? '';
    } catch (error) {
      this.logger.error('Image analysis error:', error);
      throw new Error('Failed to analyze image');
    }
  }

  /**
   * Explain a concept or image
   */
  async explain(input: string, imageUrl?: string): Promise<string> {
    if (imageUrl) {
      return this.analyzeImage(
        imageUrl,
        `Explain what's in this image: ${input}`,
      );
    }
    return this.chat(`Explain this concept: ${input}`);
  }

  /**
   * Extract information or ideas from text or image
   */
  async extract(
    extractionType: string,
    input: string,
    imageUrl?: string,
  ): Promise<string> {
    const prompt = `Extract ${extractionType} from the following: ${input}`;
    if (imageUrl) {
      return this.analyzeImage(imageUrl, prompt);
    }
    return this.chat(prompt);
  }

  /**
   * Summarize content
   */
  async summarize(content: string, imageUrl?: string): Promise<string> {
    if (imageUrl) {
      return this.analyzeImage(
        imageUrl,
        `Summarize what you see in this image. Context: ${content}`,
      );
    }
    return this.chat(`Summarize the following: ${content}`);
  }

  /**
   * Answer questions about text or images
   */
  async answerQuestion(
    question: string,
    context?: string,
    imageUrl?: string,
  ): Promise<string> {
    const fullPrompt = context
      ? `Context: ${context}\n\nQuestion: ${question}`
      : question;

    if (imageUrl) {
      return this.analyzeImage(imageUrl, fullPrompt);
    }
    return this.chat(fullPrompt);
  }

  /**
   * Understand and describe a sketch
   */
  async describeSketch(imageUrl: string): Promise<string> {
    return this.analyzeImage(
      imageUrl,
      'This is a sketch or drawing. Describe what it represents in structured detail. ' +
        'Include: main subject, style, key elements, potential use cases, and any text or labels.',
    );
  }

  /**
   * Helper: Fetch image and convert to base64
   */
  private async fetchImageAsBase64(
    url: string,
  ): Promise<{ base64: string; mimeType: string }> {
    try {
      const response = await fetch(url);
      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      const base64 = buffer.toString('base64');
      const mimeType = response.headers.get('content-type') ?? 'image/jpeg';

      return { base64, mimeType };
    } catch (error) {
      this.logger.error('Image fetch error:', error);
      throw new Error('Failed to fetch image');
    }
  }
}
