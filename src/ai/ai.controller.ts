/* eslint-disable @typescript-eslint/no-unsafe-return */
/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
import {
  Controller,
  Post,
  Body,
  UseGuards,
  UseInterceptors,
  UploadedFile,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiConsumes,
  ApiBody,
} from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthUser } from '../auth/auth.service';
import { GeminiService } from './gemini.service';
import { CloudinaryService } from './cloudinary.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  ChatDto,
  AnalyzeImageDto,
  ExplainDto,
  ExtractDto,
  SummarizeDto,
  AnswerQuestionDto,
  DescribeSketchDto,
} from './dto/ai.dto';

@ApiTags('AI')
@Controller('ai')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth('JWT-auth')
export class AiController {
  constructor(
    private readonly geminiService: GeminiService,
    private readonly cloudinaryService: CloudinaryService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('chat')
  @ApiOperation({
    summary: 'Chat with Gemini AI',
    description:
      'Have a general conversation with Gemini AI. Ask questions, get explanations, brainstorm ideas, ' +
      'or discuss any topic. The AI maintains context within the conversation.',
  })
  @ApiBody({ type: ChatDto })
  @ApiResponse({
    status: 200,
    description: 'AI response generated successfully',
    schema: {
      example: {
        response:
          'Machine learning is a subset of artificial intelligence that enables computers to learn ' +
          'from data without being explicitly programmed. It uses algorithms to identify patterns...',
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - Valid JWT token required',
  })
  @ApiResponse({
    status: 500,
    description: 'Failed to generate AI response',
  })
  async chat(@CurrentUser() user: AuthUser, @Body() dto: ChatDto) {
    const response = await this.geminiService.chat(dto.prompt);
    return { response };
  }

  @Post('analyze-image')
  @ApiOperation({
    summary: 'Analyze an image with Gemini Vision AI',
    description:
      'Upload an image URL for detailed AI analysis. Gemini Vision will identify objects, text, people, scenes, colors, ' +
      'and provide comprehensive insights. The analysis is saved to your account history and linked to the asset.',
  })
  @ApiBody({ type: AnalyzeImageDto })
  @ApiResponse({
    status: 200,
    description:
      'Image analyzed successfully. Returns detailed analysis and asset ID for reference.',
    schema: {
      example: {
        response:
          'This image shows a modern office workspace with a laptop, notebook, and coffee mug on a wooden desk. ' +
          'The laptop screen displays code in what appears to be VS Code. Natural lighting comes from a window on the right. ' +
          'The overall aesthetic is minimalist and professional.',
        assetId: '123e4567-e89b-12d3-a456-426614174000',
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized - Valid JWT token required',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid image URL or unable to fetch image',
  })
  async analyzeImage(
    @CurrentUser() user: AuthUser,
    @Body() dto: AnalyzeImageDto,
  ) {
    const response = await this.geminiService.analyzeImage(
      dto.imageUrl,
      dto.prompt,
    );

    // Save analysis to database
    const asset = await this.findOrCreateAsset(user.id, dto.imageUrl);
    await this.prisma.analysis.create({
      data: {
        userId: user.id,
        assetId: asset.id,
        analysisType: 'analyze',
        prompt: dto.prompt ?? 'Analyze this image',
        response,
      },
    });

    return { response, assetId: asset.id };
  }

  @Post('explain')
  @ApiOperation({
    summary: 'Explain a concept or image content',
    description:
      'Get clear, detailed explanations of complex concepts, technical topics, or image content. ' +
      'Gemini will break down the topic into understandable parts with examples and context. ' +
      'Can work with text prompts or images.',
  })
  @ApiBody({ type: ExplainDto })
  @ApiResponse({
    status: 200,
    description: 'Explanation generated successfully',
    schema: {
      example: {
        response:
          'Quantum computing leverages quantum mechanical phenomena like superposition and entanglement. ' +
          'Unlike classical bits (0 or 1), quantum bits (qubits) can exist in multiple states simultaneously...',
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized',
  })
  async explain(@CurrentUser() user: AuthUser, @Body() dto: ExplainDto) {
    const response = await this.geminiService.explain(dto.input, dto.imageUrl);

    if (dto.imageUrl) {
      const asset = await this.findOrCreateAsset(user.id, dto.imageUrl);
      await this.prisma.analysis.create({
        data: {
          userId: user.id,
          assetId: asset.id,
          analysisType: 'explain',
          prompt: dto.input,
          response,
        },
      });
    }

    return { response };
  }

  @Post('extract')
  @ApiOperation({
    summary: 'Extract specific information from text or images',
    description:
      'Use AI to extract specific types of information: key ideas, keywords, concepts, structural elements, or data. ' +
      'Useful for analyzing documents, presentations, diagrams, or any content where you need specific insights extracted. ' +
      'Supports both text input and image URLs.',
  })
  @ApiBody({ type: ExtractDto })
  @ApiResponse({
    status: 200,
    description: 'Information successfully extracted',
    schema: {
      example: {
        response:
          'Key Ideas:\n1. Machine learning automates pattern recognition\n2. Neural networks mimic brain structure\n' +
          '3. Deep learning uses multiple layers for complex tasks\n4. Training requires large datasets',
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized',
  })
  async extract(@CurrentUser() user: AuthUser, @Body() dto: ExtractDto) {
    const response = await this.geminiService.extract(
      dto.extractionType,
      dto.input,
      dto.imageUrl,
    );

    if (dto.imageUrl) {
      const asset = await this.findOrCreateAsset(user.id, dto.imageUrl);
      await this.prisma.analysis.create({
        data: {
          userId: user.id,
          assetId: asset.id,
          analysisType: 'extract',
          prompt: `Extract ${dto.extractionType}: ${dto.input}`,
          response,
        },
      });
    }

    return { response };
  }

  @Post('summarize')
  @ApiOperation({
    summary: 'Summarize content or images',
    description:
      'Generate concise, accurate summaries of long text, articles, documents, or image content. ' +
      'Gemini will identify and highlight the most important points while maintaining context and meaning. ' +
      'Perfect for quickly understanding large amounts of information.',
  })
  @ApiBody({ type: SummarizeDto })
  @ApiResponse({
    status: 200,
    description: 'Summary generated successfully',
    schema: {
      example: {
        response:
          'The article discusses three main topics: 1) The evolution of AI from rule-based systems to neural networks, ' +
          '2) Current applications in healthcare, finance, and autonomous vehicles, 3) Future challenges including ethics and regulation.',
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized',
  })
  async summarize(@CurrentUser() user: AuthUser, @Body() dto: SummarizeDto) {
    const response = await this.geminiService.summarize(
      dto.content,
      dto.imageUrl,
    );

    if (dto.imageUrl) {
      const asset = await this.findOrCreateAsset(user.id, dto.imageUrl);
      await this.prisma.analysis.create({
        data: {
          userId: user.id,
          assetId: asset.id,
          analysisType: 'summarize',
          prompt: dto.content,
          response,
        },
      });
    }

    return { response };
  }

  @Post('answer')
  @ApiOperation({
    summary: 'Answer questions about text or images',
    description:
      'Ask specific questions about content, documents, or images. Provide optional context for more accurate answers. ' +
      'Gemini will analyze the content and provide detailed, contextual answers to your questions. ' +
      'Ideal for research, learning, or understanding complex visual or textual information.',
  })
  @ApiBody({ type: AnswerQuestionDto })
  @ApiResponse({
    status: 200,
    description: 'Question answered successfully',
    schema: {
      example: {
        response:
          'The main benefits of renewable energy include: 1) Reduced greenhouse gas emissions and climate impact, ' +
          '2) Sustainable and inexhaustible energy sources, 3) Lower long-term costs after initial investment, ' +
          '4) Energy independence and security, 5) Job creation in green technology sectors.',
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized',
  })
  async answerQuestion(
    @CurrentUser() user: AuthUser,
    @Body() dto: AnswerQuestionDto,
  ) {
    const response = await this.geminiService.answerQuestion(
      dto.question,
      dto.context,
      dto.imageUrl,
    );

    if (dto.imageUrl) {
      const asset = await this.findOrCreateAsset(user.id, dto.imageUrl);
      await this.prisma.analysis.create({
        data: {
          userId: user.id,
          assetId: asset.id,
          analysisType: 'answer',
          prompt: dto.question,
          response,
          metadata: dto.context ? { context: dto.context } : undefined,
        },
      });
    }

    return { response };
  }

  @Post('describe-sketch')
  @ApiOperation({
    summary: 'Describe and structure a sketch or drawing',
    description:
      'Upload a sketch, wireframe, or hand-drawn diagram and get a detailed, structured description. ' +
      'Gemini Vision will identify the main subject, style, key elements, labels, annotations, and potential use cases. ' +
      'Perfect for converting rough ideas into clear descriptions or documentation. ' +
      'The analysis is saved and linked to the sketch asset for future reference.',
  })
  @ApiBody({ type: DescribeSketchDto })
  @ApiResponse({
    status: 200,
    description: 'Sketch analyzed and described successfully',
    schema: {
      example: {
        response:
          'This sketch represents a mobile app user interface wireframe. Main Elements:\n' +
          '- Header: Logo and navigation menu (hamburger icon)\n' +
          '- Content Area: Card-based layout with 3 sections\n' +
          '- Bottom Navigation: 4 icons for Home, Search, Favorites, Profile\n' +
          'Style: Low-fidelity wireframe, hand-drawn\n' +
          'Annotations: "Hero Section" and "CTA Button" labels visible\n' +
          'Use Cases: Mobile app prototype, design presentation, development handoff',
        assetId: '123e4567-e89b-12d3-a456-426614174000',
      },
    },
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized',
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid image URL',
  })
  async describeSketch(
    @CurrentUser() user: AuthUser,
    @Body() dto: DescribeSketchDto,
  ) {
    const response = await this.geminiService.describeSketch(dto.imageUrl);

    const asset = await this.findOrCreateAsset(user.id, dto.imageUrl, 'SKETCH');
    await this.prisma.analysis.create({
      data: {
        userId: user.id,
        assetId: asset.id,
        analysisType: 'describe-sketch',
        prompt: 'Describe this sketch',
        response,
      },
    });

    return { response, assetId: asset.id };
  }

  @Post('upload-image')
  @ApiOperation({
    summary: 'Upload an image file',
    description:
      'Upload an image file (JPEG, PNG, WebP, etc.) to Cloudinary storage. ' +
      'The image will be optimized, a thumbnail generated, and saved as an asset in your account. ' +
      'Returns the image URL, thumbnail, dimensions, and asset ID for use in other AI endpoints. ' +
      'Maximum file size: 10MB recommended.',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    description: 'Image file to upload',
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
          description: 'Image file (JPEG, PNG, WebP, GIF)',
        },
      },
      required: ['file'],
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Image uploaded and processed successfully',
    schema: {
      example: {
        assetId: '123e4567-e89b-12d3-a456-426614174000',
        url: 'https://res.cloudinary.com/demo/image/upload/v1234567890/vision-forge/uploads/user-id/image.jpg',
        thumbnailUrl:
          'https://res.cloudinary.com/demo/image/upload/c_fill,h_200,w_200/v1234567890/vision-forge/uploads/user-id/image.jpg',
        width: 1920,
        height: 1080,
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'No file uploaded or invalid file format',
  })
  @ApiResponse({
    status: 401,
    description: 'Unauthorized',
  })
  @UseInterceptors(FileInterceptor('file'))
  async uploadImage(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    const result = await this.cloudinaryService.uploadImage(
      file,
      `vision-forge/uploads/${user.id}`,
    );

    // Save asset to database
    const asset = await this.prisma.asset.create({
      data: {
        userId: user.id,
        type: 'IMAGE',
        url: result.secureUrl,
        thumbnailUrl: result.thumbnailUrl,
        metadata: {
          format: result.format,
          width: result.width,
          height: result.height,
          bytes: result.bytes,
          publicId: result.publicId,
        },
      },
    });

    return {
      assetId: asset.id,
      url: result.secureUrl,
      thumbnailUrl: result.thumbnailUrl,
      width: result.width,
      height: result.height,
    };
  }

  /**
   * Helper: Find or create asset record
   */
  private async findOrCreateAsset(
    userId: string,
    url: string,
    type: 'IMAGE' | 'SKETCH' | 'GENERATED' = 'IMAGE',
  ) {
    const existing = await this.prisma.asset.findFirst({
      where: { userId, url },
    });

    if (existing) {
      return existing;
    }

    return this.prisma.asset.create({
      data: {
        userId,
        type,
        url,
      },
    });
  }
}
