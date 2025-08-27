import React, { useState, useEffect, useCallback } from "react";
import { welcomeMessages } from "./helper";
import {
  Box,
  Card,
  HStack,
  IconButton,
  Text,
  VStack,
  Button,
} from "@chakra-ui/react";
import { useColorModeValue } from "../ui/color-mode";
import {
  ExternalLinkIcon,
  Play,
  Pause,
  SkipForward,
  SkipBack,
  Square,
} from "lucide-react";
import { displayManager } from "@/utils/window-manager";
import { createSlideshowHTML } from "@/utils/HTMLContentBuilders";
import type { Segment } from "@/utils/HTMLContentBuilders";
import { generateSegments } from "@/utils/util";

interface SlideshowState {
  segments: Segment[];
  currentIndex: number;
  isPlaying: boolean;
  isVisible: boolean;
}

const CinematicWelcomeMessages: React.FC = () => {
  const [slideshowState, setSlideshowState] = useState<SlideshowState>({
    segments: [],
    currentIndex: 0,
    isPlaying: false,
    isVisible: false,
  });

  // Update slideshow when state changes
  useEffect(() => {
    if (slideshowState.isVisible && slideshowState.segments.length > 0) {
      // Send update to the display window
      const displayWindows = document.querySelectorAll("iframe");
      displayWindows.forEach((window) => {
        if (window.contentWindow) {
          window.contentWindow.postMessage(
            {
              type: "UPDATE_SLIDESHOW",
              currentIndex: slideshowState.currentIndex,
              segments: slideshowState.segments,
              isPlaying: slideshowState.isPlaying,
            },
            "*"
          );
        }
      });
    }
  }, [slideshowState]);

  // Auto-advance slideshow
  useEffect(() => {
    if (slideshowState.isPlaying && slideshowState.segments.length > 0) {
      const timer = setTimeout(() => {
        setSlideshowState((prev) => ({
          ...prev,
          currentIndex: (prev.currentIndex + 1) % prev.segments.length,
        }));
      }, 4000);

      return () => clearTimeout(timer);
    }
  }, [
    slideshowState.isPlaying,
    slideshowState.currentIndex,
    slideshowState.segments.length,
  ]);

  // Auto-advance slideshow
  useEffect(() => {
    if (slideshowState.isPlaying && slideshowState.segments.length > 0) {
      const timer = setTimeout(() => {
        setSlideshowState((prev) => ({
          ...prev,
          currentIndex: (prev.currentIndex + 1) % prev.segments.length,
        }));
      }, 4000);

      return () => clearTimeout(timer);
    }
  }, [
    slideshowState.isPlaying,
    slideshowState.currentIndex,
    slideshowState.segments.length,
  ]);

  // Update display when state changes
  useEffect(() => {
    if (slideshowState.isVisible && slideshowState.segments.length > 0) {
      const html = createSlideshowHTML(
        slideshowState.segments,
        slideshowState.currentIndex,
        slideshowState.isPlaying,
        false,
        false
      );

      // Update the display
      displayManager.openDisplay(html, 2, "Welcome Slideshow");
    }
  }, [slideshowState]);

  // Control functions
  const startSlideshow = useCallback((segments: Segment[]) => {
    setSlideshowState({
      segments,
      currentIndex: 0,
      isPlaying: true,
      isVisible: true,
    });
  }, []);

  const pauseSlideshow = useCallback(() => {
    setSlideshowState((prev) => ({ ...prev, isPlaying: false }));
  }, []);

  const resumeSlideshow = useCallback(() => {
    setSlideshowState((prev) => ({ ...prev, isPlaying: true }));
  }, []);

  const nextSlide = useCallback(() => {
    setSlideshowState((prev) => ({
      ...prev,
      currentIndex: (prev.currentIndex + 1) % prev.segments.length,
    }));
  }, []);

  const previousSlide = useCallback(() => {
    setSlideshowState((prev) => ({
      ...prev,
      currentIndex:
        prev.currentIndex === 0
          ? prev.segments.length - 1
          : prev.currentIndex - 1,
    }));
  }, []);

  const stopSlideshow = useCallback(() => {
    setSlideshowState({
      segments: [],
      currentIndex: 0,
      isPlaying: false,
      isVisible: false,
    });
  }, []);

  const loadSlide = async (index: number) => {
    try {
      const segments = generateSegments(welcomeMessages[index]);
      startSlideshow(segments);
    } catch (err) {
      console.error("Failed to start slideshow:", err);
    }
  };

  const cardBg = useColorModeValue("white", "gray.800");
  const borderColor = useColorModeValue("gray.200", "gray.600");
  return (
    <VStack alignItems="left" w="full" gap={6} h="100%" p={6}>
      <HStack justify="space-between" w="full">
        <Text fontSize="2xl" fontWeight="bold">
          Welcome Messages
        </Text>
        {/* Slideshow Controls */}
        {slideshowState.isVisible && (
          <HStack>
            <Text fontSize="md" fontWeight="semibold">
              Slideshow Controls - Slide {slideshowState.currentIndex + 1} of{" "}
              {slideshowState.segments.length}
            </Text>
            <HStack gap={2}>
              <Button size="sm" colorScheme="blue" onClick={previousSlide}>
                <SkipBack size={16} /> Previous
              </Button>
              <Button
                size="sm"
                colorScheme={slideshowState.isPlaying ? "orange" : "green"}
                onClick={
                  slideshowState.isPlaying ? pauseSlideshow : resumeSlideshow
                }
              >
                {slideshowState.isPlaying ? (
                  <Pause size={16} />
                ) : (
                  <Play size={16} />
                )}
                {slideshowState.isPlaying ? " Pause" : " Play"}
              </Button>
              <Button size="sm" colorScheme="blue" onClick={nextSlide}>
                Next <SkipForward size={16} />
              </Button>
              <Button
                size="sm"
                colorScheme="red"
                variant="outline"
                onClick={stopSlideshow}
              >
                <Square size={16} /> Stop
              </Button>
            </HStack>
          </HStack>
        )}
      </HStack>

      <VStack gap={2} alignItems="left" w="full" overflowY="auto" pt={2} pr={2}>
        {welcomeMessages.map((message, index) => (
          <Box
            key={index}
            bg={cardBg}
            px={4}
            py={1}
            borderColor={borderColor}
            borderWidth="1px"
            borderRadius="md"
            _hover={{
              borderColor: "blue.300",
              transform: "translateY(-1px)",
              shadow: "sm",
            }}
            transition="all 0.2s"
          >
            <HStack justify="space-between" align="flex-start">
              <Box
                flex="1"
                cursor="pointer"
                onClick={() => loadSlide(index)}
                _hover={{
                  opacity: 0.8,
                }}
                transition="opacity 0.2s"
                fontSize="md"
                lineHeight="1.6"
                color="gray.600"
              >
                {`${index + 1}. ${message}`}
              </Box>
            </HStack>
          </Box>
        ))}
      </VStack>
    </VStack>
  );
};

export default CinematicWelcomeMessages;
