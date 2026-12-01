import { Heading } from "@modules/common/components/ui";
const Hero = () => {
  return (
    <div className="relative h-[75vh] w-full border-b border-line bg-canvas">
      <div className="absolute inset-0 z-10 flex flex-col justify-center items-center text-center small:p-32 gap-6">
        <span>
          <Heading
            level="h1"
            className="font-serif text-[40px] leading-[44px] font-normal text-ink md:text-[64px] md:leading-[68px]"
          >
            Luxe & Lace
          </Heading>
          <Heading
            level="h2"
            className="text-[15px] leading-[22px] font-normal text-ink-muted"
          >
            Lingerie & apparel
          </Heading>
        </span>
      </div>
    </div>
  );
};

export default Hero;
