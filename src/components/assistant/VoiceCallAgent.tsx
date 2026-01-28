import { useState, useCallback, useEffect } from "react";
import { useConversation } from "@elevenlabs/react";
import { Phone, PhoneOff, Mic, MicOff, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface VoiceCallAgentProps {
  isOpen: boolean;
  onClose: () => void;
}

export function VoiceCallAgent({ isOpen, onClose }: VoiceCallAgentProps) {
  const [isConnecting, setIsConnecting] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [transcript, setTranscript] = useState<string[]>([]);
  const { toast } = useToast();

  const conversation = useConversation({
    onConnect: () => {
      console.log("Connected to agent");
      setIsConnecting(false);
    },
    onDisconnect: () => {
      console.log("Disconnected from agent");
      setCallDuration(0);
    },
    onMessage: (message) => {
      console.log("Message:", message);
      const msg = message as Record<string, any>;
      if (msg.type === "agent_response") {
        const content = msg.agent_response_event?.agent_response;
        if (content) {
          setTranscript(prev => [...prev.slice(-4), `🎓 ${content}`]);
        }
      } else if (msg.type === "user_transcript") {
        const content = msg.user_transcription_event?.user_transcript;
        if (content) {
          setTranscript(prev => [...prev.slice(-4), `You: ${content}`]);
        }
      }
    },
    onError: (error) => {
      console.error("Conversation error:", error);
      toast({
        variant: "destructive",
        title: "Connection Error",
        description: "Failed to connect. Please try again.",
      });
      setIsConnecting(false);
    },
  });

  // Call duration timer
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (conversation.status === "connected") {
      interval = setInterval(() => {
        setCallDuration(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [conversation.status]);

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const startCall = useCallback(async () => {
    setIsConnecting(true);
    setTranscript([]);

    try {
      // Request microphone permission
      await navigator.mediaDevices.getUserMedia({ audio: true });

      // Get signed URL from edge function
      const { data, error } = await supabase.functions.invoke("elevenlabs-conversation-token");

      if (error || !data?.signed_url) {
        throw new Error(error?.message || "Failed to get connection token");
      }

      // Start the conversation with WebSocket
      await conversation.startSession({
        signedUrl: data.signed_url,
      });
    } catch (error) {
      console.error("Failed to start call:", error);
      toast({
        variant: "destructive",
        title: "Call Failed",
        description: error instanceof Error ? error.message : "Could not start the call. Please check microphone permissions.",
      });
      setIsConnecting(false);
    }
  }, [conversation, toast]);

  const endCall = useCallback(async () => {
    await conversation.endSession();
    onClose();
  }, [conversation, onClose]);

  const toggleMute = useCallback(() => {
    setIsMuted(!isMuted);
    // Note: ElevenLabs SDK handles muting internally when you stop sending audio
  }, [isMuted]);

  if (!isOpen) return null;

  const isConnected = conversation.status === "connected";
  const isSpeaking = conversation.isSpeaking;

  return (
    <div className="fixed inset-0 z-50 bg-background/95 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-card rounded-3xl shadow-2xl overflow-hidden border border-border">
        {/* Header */}
        <div className="bg-gradient-to-br from-primary to-primary/80 text-primary-foreground p-6 text-center">
          <div className="relative mx-auto w-24 h-24 mb-4">
            {/* Avatar with pulse animation when speaking */}
            <div
              className={cn(
                "w-24 h-24 rounded-full bg-primary-foreground/20 flex items-center justify-center text-4xl",
                isSpeaking && "animate-pulse"
              )}
            >
              🎓
            </div>
            {/* Speaking indicator */}
            {isSpeaking && (
              <div className="absolute -bottom-1 -right-1 bg-green-500 rounded-full p-1.5">
                <Volume2 className="w-4 h-4 text-white animate-pulse" />
              </div>
            )}
          </div>
          <h2 className="text-xl font-bold">Aarambh Veda</h2>
          <p className="text-primary-foreground/80 text-sm">College Counselor</p>
          
          {/* Status */}
          <div className="mt-3 flex items-center justify-center gap-2 text-sm">
            {isConnecting ? (
              <>
                <span className="w-2 h-2 bg-yellow-400 rounded-full animate-pulse" />
                Connecting...
              </>
            ) : isConnected ? (
              <>
                <span className="w-2 h-2 bg-green-400 rounded-full" />
                {formatDuration(callDuration)}
              </>
            ) : (
              <>
                <span className="w-2 h-2 bg-gray-400 rounded-full" />
                Ready to call
              </>
            )}
          </div>
        </div>

        {/* Transcript area */}
        <div className="h-48 p-4 bg-muted/30 overflow-y-auto">
          {transcript.length === 0 ? (
            <div className="h-full flex items-center justify-center text-muted-foreground text-sm text-center">
              {isConnected 
                ? "Listening... Start speaking!"
                : "Tap the call button to connect with our AI counselor"}
            </div>
          ) : (
            <div className="space-y-2">
              {transcript.map((line, i) => (
                <p
                  key={i}
                  className={cn(
                    "text-sm p-2 rounded-lg",
                    line.startsWith("You:") 
                      ? "bg-primary/10 text-foreground ml-8" 
                      : "bg-muted text-foreground mr-8"
                  )}
                >
                  {line}
                </p>
              ))}
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="p-6 flex items-center justify-center gap-4">
          {isConnected ? (
            <>
              {/* Mute button */}
              <Button
                variant="outline"
                size="icon"
                className={cn(
                  "h-14 w-14 rounded-full",
                  isMuted && "bg-destructive/10 border-destructive text-destructive"
                )}
                onClick={toggleMute}
              >
                {isMuted ? <MicOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
              </Button>

              {/* End call button */}
              <Button
                variant="destructive"
                size="icon"
                className="h-16 w-16 rounded-full"
                onClick={endCall}
              >
                <PhoneOff className="h-7 w-7" />
              </Button>
            </>
          ) : (
            <>
              {/* Cancel button */}
              <Button
                variant="outline"
                size="icon"
                className="h-14 w-14 rounded-full"
                onClick={onClose}
                disabled={isConnecting}
              >
                <PhoneOff className="h-6 w-6" />
              </Button>

              {/* Start call button */}
              <Button
                size="icon"
                className="h-16 w-16 rounded-full bg-green-600 hover:bg-green-700"
                onClick={startCall}
                disabled={isConnecting}
              >
                <Phone className="h-7 w-7" />
              </Button>
            </>
          )}
        </div>

        {/* Footer info */}
        <div className="px-6 pb-4 text-center text-xs text-muted-foreground">
          {isConnected 
            ? "Speak naturally - I'm here to help with college admissions"
            : "Free consultation • No signup required"
          }
        </div>
      </div>
    </div>
  );
}
