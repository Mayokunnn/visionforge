import { IsString, IsOptional, IsUrl } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ChatDto {
  @ApiProperty({
    description: 'The prompt or question to ask Gemini AI',
    example: 'How does machine learning work?',
  })
  @IsString()
  prompt!: string;
}

export class AnalyzeImageDto {
  @ApiProperty({
    description: 'URL of the image to analyze',
    example: 'https://example.com/image.jpg',
  })
  @IsUrl()
  imageUrl!: string;

  @ApiProperty({
    description: 'Optional specific analysis prompt',
    example: 'What objects are in this image?',
    required: false,
  })
  @IsString()
  @IsOptional()
  prompt?: string;
}

export class ExplainDto {
  @ApiProperty({
    description: 'The concept or topic to explain',
    example: 'Explain quantum computing',
  })
  @IsString()
  input!: string;

  @ApiProperty({
    description: 'Optional image URL to explain',
    required: false,
  })
  @IsUrl()
  @IsOptional()
  imageUrl?: string;
}

export class ExtractDto {
  @ApiProperty({
    description: 'Type of information to extract',
    example: 'ideas',
    enum: ['ideas', 'keywords', 'concepts', 'structure', 'data'],
  })
  @IsString()
  extractionType!: string;

  @ApiProperty({
    description: 'The input text or context',
    example: 'Extract key ideas from this research paper...',
  })
  @IsString()
  input!: string;

  @ApiProperty({
    description: 'Optional image URL to extract information from',
    required: false,
  })
  @IsUrl()
  @IsOptional()
  imageUrl?: string;
}

export class SummarizeDto {
  @ApiProperty({
    description: 'The content to summarize',
    example: 'This is a long article about AI...',
  })
  @IsString()
  content!: string;

  @ApiProperty({
    description: 'Optional image URL to summarize',
    required: false,
  })
  @IsUrl()
  @IsOptional()
  imageUrl?: string;
}

export class AnswerQuestionDto {
  @ApiProperty({
    description: 'The question to answer',
    example: 'What are the main benefits of renewable energy?',
  })
  @IsString()
  question!: string;

  @ApiProperty({
    description: 'Optional context for the question',
    example: 'In the context of climate change...',
    required: false,
  })
  @IsString()
  @IsOptional()
  context?: string;

  @ApiProperty({
    description: 'Optional image URL to answer questions about',
    required: false,
  })
  @IsUrl()
  @IsOptional()
  imageUrl?: string;
}

export class DescribeSketchDto {
  @ApiProperty({
    description: 'URL of the sketch or drawing to describe',
    example: 'https://example.com/sketch.jpg',
  })
  @IsUrl()
  imageUrl!: string;
}
