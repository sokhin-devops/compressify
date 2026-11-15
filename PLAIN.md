# Compressify – Development Requirements

## 1. Technology Stack

Build the application using:

- Angular (latest stable version)
- TypeScript
- PrimeNG
- PrimeFlex where appropriate
- SCSS
- Angular Signals for state management
- Angular Router
- FFmpeg.wasm for video compression
- Browser Canvas API for image compression
- Web Workers for background processing

## 2. Existing Layout Reference – MANDATORY

Before writing any code, inspect my existing local project:

`D:\Project_Learning\applayout`

This project is the primary UI/UX and layout reference for Compressify.

### Requirements

1. Thoroughly inspect the existing project structure.
2. Understand its Angular architecture and component organization.
3. Identify its:
   - Main application layout
   - Sidebar and navigation
   - Header and toolbar
   - Dashboard layout
   - Content containers
   - Spacing and typography
   - Colors and design tokens
   - PrimeNG component customization
   - SCSS conventions
   - Responsive behavior
4. Reuse and adapt the existing layout design for Compressify.
5. Preserve the same overall visual identity and design consistency.
6. Use reusable components instead of duplicating layout code.

**Important:** Do not create an unrelated UI design from scratch. The new application should look and feel like a professionally adapted version of my existing `applayout` project.

You may improve usability where necessary, but do not unnecessarily change the original design language.

Do not modify my original `applayout` project. Treat it as a read-only reference.

## 3. Product

Application name: Compressify

Description: Free Image & Video Compression Studio.

Main modules:
- Dashboard
- Image Compressor
- Video Compressor
- Batch Processing
- Image Converter
- Image Resizer
- Video Converter
- Settings

## 4. Core Requirements

- Compress images while preserving visual quality.
- Compress videos while preserving visual quality.
- Support quality presets and custom settings.
- Support batch processing.
- Provide original versus compressed previews.
- Display original size, compressed size and percentage saved.
- Provide processing progress.
- Allow users to download compressed files.
- Process files locally in the browser.
- No mandatory authentication.
- No paid APIs.
- No backend dependency for the initial version.

## 5. Development Workflow

Follow these steps:

1. Inspect the existing `applayout` project.
2. Document its architecture and reusable UI components.
3. Prepare Compressify's application architecture.
4. Adapt the existing layout to the new product.
5. Implement the dashboard and navigation.
6. Implement image compression.
7. Implement video compression.
8. Implement batch processing.
9. Implement preview and download workflows.
10. Test performance, responsiveness and compression quality.

Before implementing each major module, explain its architecture and responsibilities.

## 6. Code Quality

- Clean and maintainable architecture.
- Feature-based folder organization.
- Reusable Angular components.
- Strong TypeScript typing.
- Separation of UI and processing logic.
- Avoid unnecessary dependencies.
- Avoid duplicated code.
- Proper error handling.
- Memory management for large media files.
- Lazy-load heavy processing libraries.

## 7. Final Goal

Deliver a professional, responsive Angular web application that follows my existing layout reference and provides powerful free image and video compression directly in the browser.

Prioritize excellent UX, compression quality, performance, privacy and maintainable code.